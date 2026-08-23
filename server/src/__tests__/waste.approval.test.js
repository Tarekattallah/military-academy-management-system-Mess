/* eslint-env jest */
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');

const ApprovalRequest = require('../models/approvalRequest.model');
const Waste = require('../models/waste.model');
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

describe('Waste Create - Global Approval Integration', () => {
  let adminId, storeKeeperUserId, messOfficerUserId;
  let adminToken, storeKeeperToken, messOfficerToken;
  let warehouse, product, batch;
  let validWastePayload;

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
      permissions: ['approval-requests:manage', 'approval-requests:view', 'wastes:create', 'wastes:view', 'wastes:delete']
    });

    storeKeeperToken = `${env.cookieName}=` + signToken({
      sub: storeKeeperUserId.toString(),
      username: 'store.keeper',
      roles: [{ key: 'store_keeper', name: 'Store Keeper' }],
      permissions: ['wastes:create', 'wastes:view', 'wastes:delete']
    });

    messOfficerToken = `${env.cookieName}=` + signToken({
      sub: messOfficerUserId.toString(),
      username: 'mess.officer',
      roles: [{ key: 'mess_officer', name: 'Mess Officer' }],
      permissions: [] // No wastes:create
    });

    // Reference Data
    warehouse = await Warehouse.create({ name: 'Main WH', code: 'W01', location: 'Main' });
    
    const category = await Category.create({ name: 'Food', code: 'F01' });
    const unit = await Unit.create({ name: 'KG', abbreviation: 'kg', category: 'weight' });
    product = await Product.create({ name: 'Rice', code: 'P01', category: category._id, unit: unit._id });

    // Initial Batch
    batch = await Batch.create({
      batchNumber: 'B-WST-001',
      product: product._id,
      warehouse: warehouse._id,
      initialQuantity: 100,
      availableQuantity: 100,
      unitCost: 10,
      manufacturingDate: new Date(),
      expiryDate: new Date(Date.now() + 1000000000),
      status: 'active'
    });

    validWastePayload = {
      warehouse: warehouse._id.toString(),
      wasteDate: new Date().toISOString(),
      reason: 'Expired',
      items: [{
        product: product._id.toString(),
        batch: batch._id.toString(),
        quantity: 10
      }]
    };
  });

  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  });

  beforeEach(async () => {
    // Clear out waste/approval specific data
    await ApprovalRequest.deleteMany({});
    await Waste.deleteMany({});
    await InventoryTransaction.deleteMany({});
    
    // Reset Batch
    const freshBatch = await Batch.findById(batch._id);
    freshBatch.availableQuantity = 100;
    freshBatch.status = 'active';
    await freshBatch.save();
    
    // Clear freeze
    await DailyClosing.deleteMany({});
  });

  it('1. Super Admin direct Waste -> success, no ApprovalRequest', async () => {
    await request(app)
      .post('/api/v1/wastes')
      .set('Cookie', adminToken)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(validWastePayload);

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);

    const requests = await ApprovalRequest.find();
    expect(requests.length).toBe(0);

    const wastes = await Waste.find();
    expect(wastes.length).toBe(1);
    
    const tx = await InventoryTransaction.find({ transactionType: 'waste' });
    expect(tx.length).toBe(1);

    const updatedBatch = await Batch.findById(batch._id);
    expect(updatedBatch.availableQuantity).toBe(90); // 100 - 10
  });

  it('2, 3, 4, 5. Authorized non-admin creates Waste -> 202, no inventory mutated', async () => {
    await request(app)
      .post('/api/v1/wastes')
      .set('Cookie', storeKeeperToken)
      .set('Authorization', `Bearer ${storeKeeperToken}`)
      .send(validWastePayload);

    expect(res.statusCode).toBe(202);
    expect(res.body.isApprovalRequest).toBe(true);
    expect(res.body.data.requestType).toBe('WASTE_CREATE');

    // Verification 3, 4, 5: No mutations
    const wastes = await Waste.find();
    expect(wastes.length).toBe(0);
    
    const tx = await InventoryTransaction.find({ transactionType: 'waste' });
    expect(tx.length).toBe(0);

    const updatedBatch = await Batch.findById(batch._id);
    expect(updatedBatch.availableQuantity).toBe(100);
  });

  it('6, 7. Unauthorized user (Mess Officer) attempts Waste -> 403', async () => {
    await request(app)
      .post('/api/v1/wastes')
      .set('Cookie', messOfficerToken)
      .set('Authorization', `Bearer ${messOfficerToken}`)
      .send(validWastePayload);

    expect(res.statusCode).toBe(403);
    const requests = await ApprovalRequest.find();
    expect(requests.length).toBe(0);
  });

  it('8, 9, 10, 11. Super Admin approves pending WASTE_CREATE -> executes exactly once', async () => {
    // 1. Store keeper submits
    const subRes = await request(app)
      .post('/api/v1/wastes')
      .set('Cookie', storeKeeperToken)
      .set('Authorization', `Bearer ${storeKeeperToken}`)
      .send(validWastePayload);
    const pendingReqId = subRes.body.data.publicId;

    // 2. Admin approves
    const appRes = await request(app)
      .post(`/api/v1/approval-requests/${pendingReqId}/approve`)
      .set('Cookie', adminToken)
      .set('Authorization', `Bearer ${adminToken}`);
    
    expect(appRes.statusCode).toBe(200);
    expect(appRes.body.data.status).toBe('EXECUTED');

    // 3. Verify exactly one Waste
    const wastes = await Waste.find();
    expect(wastes.length).toBe(1);
    expect(wastes[0].createdBy.toString()).toBe(storeKeeperUserId.toString()); // original requester preserved

    // 4. Verify inventory deduction
    const updatedBatch = await Batch.findById(batch._id);
    expect(updatedBatch.availableQuantity).toBe(90);

    const tx = await InventoryTransaction.find({ transactionType: 'waste' });
    expect(tx.length).toBe(1);
    expect(tx[0].performedBy.toString()).toBe(storeKeeperUserId.toString());
  });

  it('12. Reject request -> no Waste created, stock unchanged', async () => {
    const subRes = await request(app)
      .post('/api/v1/wastes')
      .set('Cookie', storeKeeperToken)
      .set('Authorization', `Bearer ${storeKeeperToken}`)
      .send(validWastePayload);
    
    const pendingReqId = subRes.body.data.publicId;
    const rejRes = await request(app)
      .post(`/api/v1/approval-requests/${pendingReqId}/reject`)
      .set('Cookie', adminToken)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Rejected by admin' });
      
    expect(rejRes.statusCode).toBe(200);
    
    const wastes = await Waste.find();
    expect(wastes.length).toBe(0);
    
    const updatedBatch = await Batch.findById(batch._id);
    expect(updatedBatch.availableQuantity).toBe(100);
  });

  it('13. Cancel request -> no Waste created, stock unchanged', async () => {
    const subRes = await request(app)
      .post('/api/v1/wastes')
      .set('Cookie', storeKeeperToken)
      .set('Authorization', `Bearer ${storeKeeperToken}`)
      .send(validWastePayload);
    
    const pendingReqId = subRes.body.data.publicId;
    const canRes = await request(app)
      .post(`/api/v1/approval-requests/${pendingReqId}/cancel`)
      .set('Cookie', storeKeeperToken)
      .set('Authorization', `Bearer ${storeKeeperToken}`);
      
    expect(canRes.statusCode).toBe(200);
    
    const wastes = await Waste.find();
    expect(wastes.length).toBe(0);
  });

  it('14. Double approval -> execution at most once', async () => {
    const subRes = await request(app)
      .post('/api/v1/wastes')
      .set('Cookie', storeKeeperToken)
      .set('Authorization', `Bearer ${storeKeeperToken}`)
      .send(validWastePayload);
    const pendingReqId = subRes.body.data.publicId;

    const [res1, res2] = await Promise.all([
      request(app).post(`/api/v1/approval-requests/${pendingReqId}/approve`).set('Cookie', adminToken).set('Authorization', `Bearer ${adminToken}`),
      request(app).post(`/api/v1/approval-requests/${pendingReqId}/approve`).set('Cookie', adminToken).set('Authorization', `Bearer ${adminToken}`)
    ]);

    expect([res1.statusCode, res2.statusCode]).toContain(200);
    expect([res1.statusCode, res2.statusCode]).toContain(400); // One fails because it's no longer pending
    
    const wastes = await Waste.find();
    expect(wastes.length).toBe(1); // Only one execution
    
    const updatedBatch = await Batch.findById(batch._id);
    expect(updatedBatch.availableQuantity).toBe(90);
  });

  it('15. Frozen day before approval -> approval execution fails safely', async () => {
    const subRes = await request(app)
      .post('/api/v1/wastes')
      .set('Cookie', storeKeeperToken)
      .set('Authorization', `Bearer ${storeKeeperToken}`)
      .send(validWastePayload);
    const pendingReqId = subRes.body.data.publicId;

    // Freeze!
    const logicalDate = new Date();
    logicalDate.setUTCHours(0, 0, 0, 0);
    await DailyClosing.create({
      logicalDate,
      warehouse: warehouse._id,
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

    const wastes = await Waste.find();
    expect(wastes.length).toBe(0);
    
    const updatedBatch = await Batch.findById(batch._id);
    expect(updatedBatch.availableQuantity).toBe(100);
  });

  it('16. Invalid/stale payload -> safe failure, no partial mutation', async () => {
    const subRes = await request(app)
      .post('/api/v1/wastes')
      .set('Cookie', storeKeeperToken)
      .set('Authorization', `Bearer ${storeKeeperToken}`)
      .send(validWastePayload);
    const pendingReqId = subRes.body.data.publicId;

    // Change Batch state so it's stale (e.g. status = inactive or qty = 0)
    const freshBatch = await Batch.findById(batch._id);
    freshBatch.availableQuantity = 0;
    await freshBatch.save();

    const appRes = await request(app)
      .post(`/api/v1/approval-requests/${pendingReqId}/approve`)
      .set('Cookie', adminToken)
      .set('Authorization', `Bearer ${adminToken}`);
    
    expect(appRes.statusCode).toBe(400); // Service rejects

    const reqAfter = await ApprovalRequest.findOne({ publicId: pendingReqId });
    expect(reqAfter.status).toBe('FAILED');
    
    const wastes = await Waste.find();
    expect(wastes.length).toBe(0);
  });

  describe('Waste Cancel - Global Approval Integration', () => {
    let existingWaste;
    
    beforeEach(async () => {
      await request(app)
        .post('/api/v1/wastes')
        .set('Cookie', adminToken)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validWastePayload);
      
      const wastes = await Waste.find();
      existingWaste = wastes[0];
    });

    it('Super Admin direct cancel -> success', async () => {
      const res = await request(app)
        .post(`/api/v1/wastes/${existingWaste._id}/cancel`)
        .set('Cookie', adminToken)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Mistake' });

      expect(res.statusCode).toBe(200);
      const reqs = await ApprovalRequest.find();
      expect(reqs.length).toBe(0);
      
      const updated = await Waste.findById(existingWaste._id);
      expect(updated.status).toBe('cancelled');
    });

    it('Authorized non-admin cancel -> 202', async () => {
      const res = await request(app)
        .post(`/api/v1/wastes/${existingWaste._id}/cancel`)
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`)
        .send({ reason: 'Mistake' });

      expect(res.statusCode).toBe(202);
      expect(res.body.isApprovalRequest).toBe(true);

      const updated = await Waste.findById(existingWaste._id);
      expect(updated.status).toBe('completed'); // Not cancelled yet
    });

    it('Super Admin approves pending cancel -> executes exactly once', async () => {
      const subRes = await request(app)
        .post(`/api/v1/wastes/${existingWaste._id}/cancel`)
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`)
        .send({ reason: 'Mistake' });
      
      const pendingReqId = subRes.body.data.publicId;

      const appRes = await request(app)
        .post(`/api/v1/approval-requests/${pendingReqId}/approve`)
        .set('Cookie', adminToken)
        .set('Authorization', `Bearer ${adminToken}`);
      
      expect(appRes.statusCode).toBe(200);
      
      const updated = await Waste.findById(existingWaste._id);
      expect(updated.status).toBe('cancelled');
    });

    it('Reject pending cancel -> no cancellation', async () => {
      const subRes = await request(app)
        .post(`/api/v1/wastes/${existingWaste._id}/cancel`)
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`)
        .send({ reason: 'Mistake' });
      
      const pendingReqId = subRes.body.data.publicId;

      const appRes = await request(app)
        .post(`/api/v1/approval-requests/${pendingReqId}/reject`)
        .set('Cookie', adminToken)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Mistake' });
      
      expect(appRes.statusCode).toBe(200);
      
      const updated = await Waste.findById(existingWaste._id);
      expect(updated.status).toBe('completed');
    });

    it('Requester cancels pending cancel -> no cancellation', async () => {
      const subRes = await request(app)
        .post(`/api/v1/wastes/${existingWaste._id}/cancel`)
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`)
        .send({ reason: 'Mistake' });
      
      const pendingReqId = subRes.body.data.publicId;

      const appRes = await request(app)
        .post(`/api/v1/approval-requests/${pendingReqId}/cancel`)
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`);
      
      expect(appRes.statusCode).toBe(200);
      
      const updated = await Waste.findById(existingWaste._id);
      expect(updated.status).toBe('completed');
    });

    it('Unauthorized user cancel -> 403', async () => {
      const res = await request(app)
        .post(`/api/v1/wastes/${existingWaste._id}/cancel`)
        .set('Cookie', messOfficerToken)
        .set('Authorization', `Bearer ${messOfficerToken}`)
        .send({ reason: 'Mistake' });

      expect(res.statusCode).toBe(403);
    });
  });
});
