/* eslint-env jest */
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');

const ApprovalRequest = require('../models/approvalRequest.model');
const Transfer = require('../models/transfer.model');
const Batch = require('../models/batch.model');
const InventoryTransaction = require('../models/inventoryTransaction.model');
const Warehouse = require('../models/warehouse.model');
const Product = require('../models/product.model');
const Category = require('../models/category.model');
const Unit = require('../models/unit.model');
const { signToken } = require('../utils/jwt');
const env = require('../config/env');
const DailyClosing = require('../models/dailyClosing.model');

const TEST_MONGO_URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/mmwms_test';

describe('Transfer - Global Approval Integration', () => {
  let adminId, storeKeeperUserId, messOfficerUserId;
  let adminToken, storeKeeperToken, messOfficerToken;
  let sourceWarehouse, destWarehouse, product, sourceBatch;
  let validTransferPayload;

  beforeAll(async () => {
    await mongoose.connect(TEST_MONGO_URI);
    await mongoose.connection.db.dropDatabase();

    // Users
    adminId = new mongoose.Types.ObjectId();
    storeKeeperUserId = new mongoose.Types.ObjectId();
    messOfficerUserId = new mongoose.Types.ObjectId();

    await mongoose.connection.db.collection('users').insertMany([
      { _id: adminId, username: 'admin', displayName: 'Admin User', passwordHash: 'dummy' },
      { _id: storeKeeperUserId, username: 'store.keeper', displayName: 'Store Keeper', passwordHash: 'dummy' },
      { _id: messOfficerUserId, username: 'mess.officer', displayName: 'Mess Officer', passwordHash: 'dummy' },
    ]);

    adminToken = `${env.cookieName}=` + signToken({
      sub: adminId.toString(),
      username: 'admin',
      roles: [{ key: 'super_admin', name: 'Super Administrator' }],
      permissions: ['approval-requests:manage', 'approval-requests:view', 'transfers:create', 'transfers:view', 'transfers:delete']
    });

    storeKeeperToken = `${env.cookieName}=` + signToken({
      sub: storeKeeperUserId.toString(),
      username: 'store.keeper',
      roles: [{ key: 'store_keeper', name: 'Store Keeper' }],
      permissions: ['transfers:create', 'transfers:view', 'transfers:delete']
    });

    messOfficerToken = `${env.cookieName}=` + signToken({
      sub: messOfficerUserId.toString(),
      username: 'mess.officer',
      roles: [{ key: 'mess_officer', name: 'Mess Officer' }],
      permissions: [] // No transfer permissions
    });

    // Reference Data
    sourceWarehouse = await Warehouse.create({ name: 'Source WH', code: 'W-SRC', location: 'Wing A' });
    destWarehouse = await Warehouse.create({ name: 'Dest WH', code: 'W-DST', location: 'Wing B' });

    const category = await Category.create({ name: 'Food', code: 'F01' });
    const unit = await Unit.create({ name: 'KG', abbreviation: 'kg', category: 'weight' });
    product = await Product.create({ name: 'Rice', code: 'P01', category: category._id, unit: unit._id });

    sourceBatch = await Batch.create({
      batchNumber: 'B-SRC-001',
      product: product._id,
      warehouse: sourceWarehouse._id,
      initialQuantity: 100,
      availableQuantity: 100,
      unitCost: 15,
      status: 'active'
    });

    validTransferPayload = {
      sourceWarehouse: sourceWarehouse._id.toString(),
      destinationWarehouse: destWarehouse._id.toString(),
      transferDate: new Date().toISOString(),
      notes: 'Transfer rice for cooking',
      items: [{
        product: product._id.toString(),
        sourceBatch: sourceBatch._id.toString(),
        destinationBatchNumber: 'B-DST-001',
        quantity: 20
      }]
    };
  });

  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  });

  beforeEach(async () => {
    // Clear out transfer/approval specific data
    await ApprovalRequest.deleteMany({});
    await Transfer.deleteMany({});
    await InventoryTransaction.deleteMany({});
    await Batch.deleteMany({ _id: { $ne: sourceBatch._id } });

    // Reset source batch
    const freshBatch = await Batch.findById(sourceBatch._id);
    freshBatch.availableQuantity = 100;
    freshBatch.status = 'active';
    await freshBatch.save();

    // Clear freeze
    await DailyClosing.deleteMany({});
  });

  describe('TRANSFER CREATE WORKFLOW', () => {
    it('1. Super Admin direct Transfer -> success, no ApprovalRequest', async () => {
      const res = await request(app)
        .post('/api/v1/transfers')
        .set('Cookie', adminToken)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validTransferPayload);

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);

      const requests = await ApprovalRequest.find();
      expect(requests.length).toBe(0);

      const transfers = await Transfer.find();
      expect(transfers.length).toBe(1);

      // Verify inventory changes: source decreased, dest created and increased
      const srcB = await Batch.findById(sourceBatch._id);
      expect(srcB.availableQuantity).toBe(80);

      const dstB = await Batch.findOne({ warehouse: destWarehouse._id, batchNumber: 'B-DST-001' });
      expect(dstB).toBeDefined();
      expect(dstB.availableQuantity).toBe(20);

      const txs = await InventoryTransaction.find({ referenceType: 'Transfer' });
      expect(txs.length).toBe(2); // 1 transfer_out + 1 transfer_in
    });

    it('2, 3, 4, 5, 6, 7. Authorized non-admin creates Transfer -> 202, no inventory mutated', async () => {
      const res = await request(app)
        .post('/api/v1/transfers')
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`)
        .send(validTransferPayload);

      expect(res.statusCode).toBe(202);
      expect(res.body.isApprovalRequest).toBe(true);
      expect(res.body.data.requestType).toBe('TRANSFER_CREATE');

      // 3. No transfer document
      const transfers = await Transfer.find();
      expect(transfers.length).toBe(0);

      // 4. Source inventory unchanged
      const srcB = await Batch.findById(sourceBatch._id);
      expect(srcB.availableQuantity).toBe(100);

      // 5. Destination inventory unchanged
      const dstB = await Batch.findOne({ warehouse: destWarehouse._id, batchNumber: 'B-DST-001' });
      expect(dstB).toBeNull();

      // 6. No Inventory Transaction
      const txs = await InventoryTransaction.find();
      expect(txs.length).toBe(0);
    });

    it('8, 9. Unauthorized user (Mess Officer) attempts Transfer -> 403', async () => {
      const res = await request(app)
        .post('/api/v1/transfers')
        .set('Cookie', messOfficerToken)
        .set('Authorization', `Bearer ${messOfficerToken}`)
        .send(validTransferPayload);

      expect(res.statusCode).toBe(403);
      const requests = await ApprovalRequest.find();
      expect(requests.length).toBe(0);
    });

    it('10, 11, 12, 13, 14, 15. Super Admin approves Transfer -> executes exactly once with full inventory integrity', async () => {
      const subRes = await request(app)
        .post('/api/v1/transfers')
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`)
        .send(validTransferPayload);
      const pendingReqId = subRes.body.data.publicId;

      const appRes = await request(app)
        .post(`/api/v1/approval-requests/${pendingReqId}/approve`)
        .set('Cookie', adminToken)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(appRes.statusCode).toBe(200);
      expect(appRes.body.data.status).toBe('EXECUTED');

      // 11. Exactly one Transfer created
      const transfers = await Transfer.find();
      expect(transfers.length).toBe(1);
      expect(transfers[0].createdBy.toString()).toBe(storeKeeperUserId.toString()); // original requester preserved

      // 12. Source decreases
      const srcB = await Batch.findById(sourceBatch._id);
      expect(srcB.availableQuantity).toBe(80);

      // 13. Destination increases
      const dstB = await Batch.findOne({ warehouse: destWarehouse._id, batchNumber: 'B-DST-001' });
      expect(dstB).toBeDefined();
      expect(dstB.availableQuantity).toBe(20);

      // 14. Transactions created with correct audit
      const txs = await InventoryTransaction.find({ referenceType: 'Transfer' });
      expect(txs.length).toBe(2);
      expect(txs.some(t => t.transactionType === 'transfer_out' && t.performedBy.toString() === storeKeeperUserId.toString())).toBe(true);
      expect(txs.some(t => t.transactionType === 'transfer_in' && t.performedBy.toString() === storeKeeperUserId.toString())).toBe(true);
    });

    it('16. Reject Transfer request -> no Transfer created, inventory unchanged', async () => {
      const subRes = await request(app)
        .post('/api/v1/transfers')
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`)
        .send(validTransferPayload);
      const pendingReqId = subRes.body.data.publicId;

      const rejRes = await request(app)
        .post(`/api/v1/approval-requests/${pendingReqId}/reject`)
        .set('Cookie', adminToken)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Transfer not needed today' });

      expect(rejRes.statusCode).toBe(200);

      const transfers = await Transfer.find();
      expect(transfers.length).toBe(0);

      const srcB = await Batch.findById(sourceBatch._id);
      expect(srcB.availableQuantity).toBe(100);
    });

    it('17. Cancel ApprovalRequest -> cancelled, no mutation', async () => {
      const subRes = await request(app)
        .post('/api/v1/transfers')
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`)
        .send(validTransferPayload);
      const pendingReqId = subRes.body.data.publicId;

      const canRes = await request(app)
        .post(`/api/v1/approval-requests/${pendingReqId}/cancel`)
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`);

      expect(canRes.statusCode).toBe(200);

      const transfers = await Transfer.find();
      expect(transfers.length).toBe(0);
    });

    it('18. Double approval -> executes at most once', async () => {
      const subRes = await request(app)
        .post('/api/v1/transfers')
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`)
        .send(validTransferPayload);
      const pendingReqId = subRes.body.data.publicId;

      const [res1, res2] = await Promise.all([
        request(app).post(`/api/v1/approval-requests/${pendingReqId}/approve`).set('Cookie', adminToken).set('Authorization', `Bearer ${adminToken}`),
        request(app).post(`/api/v1/approval-requests/${pendingReqId}/approve`).set('Cookie', adminToken).set('Authorization', `Bearer ${adminToken}`)
      ]);

      expect([res1.statusCode, res2.statusCode]).toContain(200);
      expect([res1.statusCode, res2.statusCode]).toContain(400);

      const transfers = await Transfer.find();
      expect(transfers.length).toBe(1);

      const srcB = await Batch.findById(sourceBatch._id);
      expect(srcB.availableQuantity).toBe(80);
    });

    it('19. Frozen day before approval -> approval execution fails safely, no partial mutation', async () => {
      const subRes = await request(app)
        .post('/api/v1/transfers')
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`)
        .send(validTransferPayload);
      const pendingReqId = subRes.body.data.publicId;

      // Freeze source warehouse
      const logicalDate = new Date();
      logicalDate.setUTCHours(0, 0, 0, 0);
      await DailyClosing.create({
        logicalDate,
        warehouse: sourceWarehouse._id,
        status: 'CLOSED',
        openedBy: adminId
      });

      const appRes = await request(app)
        .post(`/api/v1/approval-requests/${pendingReqId}/approve`)
        .set('Cookie', adminToken)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(appRes.statusCode).toBe(403);

      const reqAfter = await ApprovalRequest.findOne({ publicId: pendingReqId });
      expect(reqAfter.status).toBe('FAILED');
      expect(reqAfter.executionResult).toContain('Operational day is frozen');

      const transfers = await Transfer.find();
      expect(transfers.length).toBe(0);

      const srcB = await Batch.findById(sourceBatch._id);
      expect(srcB.availableQuantity).toBe(100);
    });

    it('20. Stale/invalid Transfer state at approval time -> safe failure', async () => {
      const subRes = await request(app)
        .post('/api/v1/transfers')
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`)
        .send(validTransferPayload);
      const pendingReqId = subRes.body.data.publicId;

      // Make source batch insufficient
      const freshBatch = await Batch.findById(sourceBatch._id);
      freshBatch.availableQuantity = 5; // Less than requested 20
      await freshBatch.save();

      const appRes = await request(app)
        .post(`/api/v1/approval-requests/${pendingReqId}/approve`)
        .set('Cookie', adminToken)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(appRes.statusCode).toBe(400);

      const reqAfter = await ApprovalRequest.findOne({ publicId: pendingReqId });
      expect(reqAfter.status).toBe('FAILED');

      const transfers = await Transfer.find();
      expect(transfers.length).toBe(0);
    });
  });

  describe('TRANSFER CANCEL WORKFLOW', () => {
    let existingTransfer;

    beforeEach(async () => {
      // Create a completed transfer directly via admin
      const res = await request(app)
        .post('/api/v1/transfers')
        .set('Cookie', adminToken)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validTransferPayload);
      existingTransfer = res.body.data;
    });

    it('21. Super Admin cancels Transfer directly -> success', async () => {
      const res = await request(app)
        .post(`/api/v1/transfers/${existingTransfer._id}/cancel`)
        .set('Cookie', adminToken)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Admin voiding transfer' });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.status).toBe('cancelled');

      // Check reversal
      const srcB = await Batch.findById(sourceBatch._id);
      expect(srcB.availableQuantity).toBe(100); // 80 + 20

      const dstB = await Batch.findOne({ warehouse: destWarehouse._id, batchNumber: 'B-DST-001' });
      expect(dstB.availableQuantity).toBe(0); // 20 - 20
    });

    it('22, 23. Authorized non-admin submits Transfer Cancel -> 202, no reversal before approval', async () => {
      const res = await request(app)
        .post(`/api/v1/transfers/${existingTransfer._id}/cancel`)
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`)
        .send({ reason: 'Wrong quantity sent' });

      expect(res.statusCode).toBe(202);
      expect(res.body.isApprovalRequest).toBe(true);
      expect(res.body.data.requestType).toBe('TRANSFER_CANCEL');

      // 23. Verify transfer is still completed before approval
      const trf = await Transfer.findById(existingTransfer._id);
      expect(trf.status).toBe('completed');

      const srcB = await Batch.findById(sourceBatch._id);
      expect(srcB.availableQuantity).toBe(80); // unchanged
    });

    it('24, 25. Super Admin approves cancellation -> reversal occurs exactly once', async () => {
      const subRes = await request(app)
        .post(`/api/v1/transfers/${existingTransfer._id}/cancel`)
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`)
        .send({ reason: 'Wrong quantity sent' });
      const pendingReqId = subRes.body.data.publicId;

      const appRes = await request(app)
        .post(`/api/v1/approval-requests/${pendingReqId}/approve`)
        .set('Cookie', adminToken)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(appRes.statusCode).toBe(200);
      expect(appRes.body.data.status).toBe('EXECUTED');

      // 25. Verify status and reversal
      const trf = await Transfer.findById(existingTransfer._id);
      expect(trf.status).toBe('cancelled');

      const srcB = await Batch.findById(sourceBatch._id);
      expect(srcB.availableQuantity).toBe(100);

      const dstB = await Batch.findOne({ warehouse: destWarehouse._id, batchNumber: 'B-DST-001' });
      expect(dstB.availableQuantity).toBe(0);

      // Verify cancellation transactions created with correct actor
      const cancelTxs = await InventoryTransaction.find({ transactionType: { $in: ['cancellation', 'reversal'] } });
      expect(cancelTxs.length).toBe(2);
      expect(cancelTxs[0].performedBy.toString()).toBe(storeKeeperUserId.toString());
    });

    it('26. Reject cancellation -> transfer remains completed, no reversal', async () => {
      const subRes = await request(app)
        .post(`/api/v1/transfers/${existingTransfer._id}/cancel`)
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`)
        .send({ reason: 'Wrong quantity sent' });
      const pendingReqId = subRes.body.data.publicId;

      const rejRes = await request(app)
        .post(`/api/v1/approval-requests/${pendingReqId}/reject`)
        .set('Cookie', adminToken)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Cancel rejected by supervisor' });

      expect(rejRes.statusCode).toBe(200);

      const trf = await Transfer.findById(existingTransfer._id);
      expect(trf.status).toBe('completed');

      const srcB = await Batch.findById(sourceBatch._id);
      expect(srcB.availableQuantity).toBe(80);
    });

    it('27. Cancel ApprovalRequest for cancellation -> transfer remains completed', async () => {
      const subRes = await request(app)
        .post(`/api/v1/transfers/${existingTransfer._id}/cancel`)
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`)
        .send({ reason: 'Wrong quantity sent' });
      const pendingReqId = subRes.body.data.publicId;

      const canRes = await request(app)
        .post(`/api/v1/approval-requests/${pendingReqId}/cancel`)
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`);

      expect(canRes.statusCode).toBe(200);

      const trf = await Transfer.findById(existingTransfer._id);
      expect(trf.status).toBe('completed');
    });

    it('28. Double approval of cancellation -> reversal executes at most once', async () => {
      const subRes = await request(app)
        .post(`/api/v1/transfers/${existingTransfer._id}/cancel`)
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`)
        .send({ reason: 'Wrong quantity sent' });
      const pendingReqId = subRes.body.data.publicId;

      const [res1, res2] = await Promise.all([
        request(app).post(`/api/v1/approval-requests/${pendingReqId}/approve`).set('Cookie', adminToken).set('Authorization', `Bearer ${adminToken}`),
        request(app).post(`/api/v1/approval-requests/${pendingReqId}/approve`).set('Cookie', adminToken).set('Authorization', `Bearer ${adminToken}`)
      ]);

      expect([res1.statusCode, res2.statusCode]).toContain(200);
      expect([res1.statusCode, res2.statusCode]).toContain(400);

      const srcB = await Batch.findById(sourceBatch._id);
      expect(srcB.availableQuantity).toBe(100); // Reverted once, not twice
    });

    it('29. Frozen day before cancellation approval -> fails safely', async () => {
      const subRes = await request(app)
        .post(`/api/v1/transfers/${existingTransfer._id}/cancel`)
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`)
        .send({ reason: 'Wrong quantity sent' });
      const pendingReqId = subRes.body.data.publicId;

      // Freeze destination warehouse
      const logicalDate = new Date();
      logicalDate.setUTCHours(0, 0, 0, 0);
      await DailyClosing.create({
        logicalDate,
        warehouse: destWarehouse._id,
        status: 'CLOSED',
        openedBy: adminId
      });

      const appRes = await request(app)
        .post(`/api/v1/approval-requests/${pendingReqId}/approve`)
        .set('Cookie', adminToken)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(appRes.statusCode).toBe(403);

      const reqAfter = await ApprovalRequest.findOne({ publicId: pendingReqId });
      expect(reqAfter.status).toBe('FAILED');

      const trf = await Transfer.findById(existingTransfer._id);
      expect(trf.status).toBe('completed');
    });

    it('30. Unauthorized cancellation -> 403', async () => {
      const res = await request(app)
        .post(`/api/v1/transfers/${existingTransfer._id}/cancel`)
        .set('Cookie', messOfficerToken)
        .set('Authorization', `Bearer ${messOfficerToken}`)
        .send({ reason: 'Mess officer unauthorized' });

      expect(res.statusCode).toBe(403);
      const reqs = await ApprovalRequest.find();
      expect(reqs.length).toBe(0);
    });
  });
});
