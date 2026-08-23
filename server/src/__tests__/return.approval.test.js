/* eslint-env jest */
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');

const ApprovalRequest = require('../models/approvalRequest.model');
const Return = require('../models/return.model');
const Batch = require('../models/batch.model');
const InventoryTransaction = require('../models/inventoryTransaction.model');
const Warehouse = require('../models/warehouse.model');
const Supplier = require('../models/supplier.model');
const Product = require('../models/product.model');
const Category = require('../models/category.model');
const Unit = require('../models/unit.model');
const { signToken } = require('../utils/jwt');
const env = require('../config/env');
const DailyClosing = require('../models/dailyClosing.model');

const TEST_MONGO_URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/mmwms_test';

describe('Return - Global Approval Integration', () => {
  let adminId, storeKeeperUserId, unauthorizedUserId;
  let adminToken, storeKeeperToken, unauthorizedToken;
  let warehouse, supplier, product, batch;
  let validReturnPayload;

  beforeAll(async () => {
    await mongoose.connect(TEST_MONGO_URI);
    await mongoose.connection.db.dropDatabase();

    // Users
    adminId = new mongoose.Types.ObjectId();
    storeKeeperUserId = new mongoose.Types.ObjectId();
    unauthorizedUserId = new mongoose.Types.ObjectId();

    await mongoose.connection.db.collection('users').insertMany([
      { _id: adminId, username: 'admin', displayName: 'Admin User', passwordHash: 'dummy' },
      { _id: storeKeeperUserId, username: 'store.keeper', displayName: 'Store Keeper', passwordHash: 'dummy' },
      { _id: unauthorizedUserId, username: 'unauth.user', displayName: 'Unauth User', passwordHash: 'dummy' },
    ]);

    adminToken = `${env.cookieName}=` + signToken({
      sub: adminId.toString(),
      username: 'admin',
      roles: [{ key: 'super_admin', name: 'Super Administrator' }],
      permissions: ['approval-requests:manage', 'approval-requests:view', 'returns:create', 'returns:view', 'returns:delete']
    });

    storeKeeperToken = `${env.cookieName}=` + signToken({
      sub: storeKeeperUserId.toString(),
      username: 'store.keeper',
      roles: [{ key: 'store_keeper', name: 'Store Keeper' }],
      permissions: ['returns:create', 'returns:view', 'returns:delete']
    });

    unauthorizedToken = `${env.cookieName}=` + signToken({
      sub: unauthorizedUserId.toString(),
      username: 'unauth.user',
      roles: [{ key: 'unauth', name: 'Unauthorized User' }],
      permissions: []
    });

    // Reference Data
    warehouse = await Warehouse.create({ name: 'Central WH', code: 'W-CEN', location: 'Wing A' });
    supplier = await Supplier.create({ name: 'Global Supply', code: 'S-GLB' });

    const category = await Category.create({ name: 'Food', code: 'F01' });
    const unit = await Unit.create({ name: 'KG', abbreviation: 'kg', category: 'weight' });
    product = await Product.create({ name: 'Flour', code: 'P-FLOUR', category: category._id, unit: unit._id });

    batch = await Batch.create({
      batchNumber: 'B-RET-001',
      product: product._id,
      warehouse: warehouse._id,
      supplier: supplier._id,
      initialQuantity: 100,
      availableQuantity: 100,
      unitCost: 10,
      status: 'active'
    });

    validReturnPayload = {
      returnType: 'return_to_supplier',
      warehouse: warehouse._id.toString(),
      supplier: supplier._id.toString(),
      returnDate: new Date().toISOString(),
      reason: 'Damaged packaging',
      items: [{
        product: product._id.toString(),
        batch: batch._id.toString(),
        quantity: 15
      }]
    };
  });

  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  });

  beforeEach(async () => {
    await ApprovalRequest.deleteMany({});
    await Return.deleteMany({});
    await InventoryTransaction.deleteMany({});
    await DailyClosing.deleteMany({});
    await Batch.findByIdAndUpdate(batch._id, { availableQuantity: 100, reservedQuantity: 0 });
  });

  describe('1. Return Create Request Interception (Non-Super-Admin)', () => {
    it('returns HTTP 202 and creates an ApprovalRequest without creating a Return yet', async () => {
      const res = await request(app)
        .post('/api/v1/returns')
        .set('Cookie', storeKeeperToken)
        .send(validReturnPayload);

      expect(res.status).toBe(202);
      expect(res.body.isApprovalRequest).toBe(true);
      expect(res.body.data).toBeDefined();
      expect(res.body.data.requestType).toBe('RETURN_CREATE');
      expect(res.body.data.status).toBe('PENDING');

      // Verify no Return was created in database
      const returnsInDb = await Return.find({});
      expect(returnsInDb.length).toBe(0);

      // Verify batch quantity was NOT deducted yet
      const currentBatch = await Batch.findById(batch._id);
      expect(currentBatch.availableQuantity).toBe(100);
    });

    it('denies 403 Forbidden for unauthorized user without creating an ApprovalRequest', async () => {
      const res = await request(app)
        .post('/api/v1/returns')
        .set('Cookie', unauthorizedToken)
        .send(validReturnPayload);

      expect(res.status).toBe(403);
      const requests = await ApprovalRequest.find({});
      expect(requests.length).toBe(0);
    });
  });

  describe('2. Direct Execution for Super Administrator', () => {
    it('bypasses ApprovalRequest and creates the Return immediately', async () => {
      const res = await request(app)
        .post('/api/v1/returns')
        .set('Cookie', adminToken)
        .send(validReturnPayload);

      expect(res.status).toBe(201);
      expect(res.body.data).toBeDefined();
      expect(res.body.isApprovalRequest).toBeUndefined();

      // Verify Return was created
      const returnsInDb = await Return.find({});
      expect(returnsInDb.length).toBe(1);

      // Verify batch quantity was deducted
      const currentBatch = await Batch.findById(batch._id);
      expect(currentBatch.availableQuantity).toBe(85);
    });
  });

  describe('3. Super Admin Approval Execution of RETURN_CREATE', () => {
    it('executes the Return and deducts batch quantity upon approval', async () => {
      // 1. Submit as Store Keeper
      const submitRes = await request(app)
        .post('/api/v1/returns')
        .set('Cookie', storeKeeperToken)
        .send(validReturnPayload);

      const publicId = submitRes.body.data.publicId;

      // 2. Approve as Super Admin
      const approveRes = await request(app)
        .post(`/api/v1/approval-requests/${publicId}/approve`)
        .set('Cookie', adminToken)
        .send();

      expect(approveRes.status).toBe(200);
      expect(approveRes.body.data.status).toBe('EXECUTED');

      // Verify Return exists
      const returnsInDb = await Return.find({});
      expect(returnsInDb.length).toBe(1);
      expect(returnsInDb[0].createdBy.toString()).toBe(storeKeeperUserId.toString());

      // Verify inventory was deducted
      const currentBatch = await Batch.findById(batch._id);
      expect(currentBatch.availableQuantity).toBe(85);

      // Verify inventory transaction was created
      const txs = await InventoryTransaction.find({ referenceType: 'Return' });
      expect(txs.length).toBe(1);
      expect(txs[0].transactionType).toBe('return_to_supplier');
    });

    it('rejects the request with reason without executing the Return', async () => {
      const submitRes = await request(app)
        .post('/api/v1/returns')
        .set('Cookie', storeKeeperToken)
        .send(validReturnPayload);

      const publicId = submitRes.body.data.publicId;

      const rejectRes = await request(app)
        .post(`/api/v1/approval-requests/${publicId}/reject`)
        .set('Cookie', adminToken)
        .send({ reason: 'Incorrect quantity' });

      expect(rejectRes.status).toBe(200);
      expect(rejectRes.body.data.status).toBe('REJECTED');

      const returnsInDb = await Return.find({});
      expect(returnsInDb.length).toBe(0);

      const currentBatch = await Batch.findById(batch._id);
      expect(currentBatch.availableQuantity).toBe(100);
    });
  });

  describe('4. Return Cancel Workflow', () => {
    let activeReturn;

    beforeEach(async () => {
      // Create a completed return directly as admin
      const res = await request(app)
        .post('/api/v1/returns')
        .set('Cookie', adminToken)
        .send(validReturnPayload);
      activeReturn = res.body.data;
    });

    it('non-admin cancellation request returns HTTP 202 ApprovalRequest', async () => {
      const res = await request(app)
        .post(`/api/v1/returns/${activeReturn._id}/cancel`)
        .set('Cookie', storeKeeperToken)
        .send({ reason: 'Vendor refused return' });

      expect(res.status).toBe(202);
      expect(res.body.isApprovalRequest).toBe(true);
      expect(res.body.data.requestType).toBe('RETURN_CANCEL');

      // Verify return is NOT cancelled yet
      const ret = await Return.findById(activeReturn._id);
      expect(ret.status).toBe('completed');
    });

    it('super admin approval of cancellation executes cancel and restores inventory', async () => {
      const submitRes = await request(app)
        .post(`/api/v1/returns/${activeReturn._id}/cancel`)
        .set('Cookie', storeKeeperToken)
        .send({ reason: 'Vendor refused return' });

      const publicId = submitRes.body.data.publicId;

      const approveRes = await request(app)
        .post(`/api/v1/approval-requests/${publicId}/approve`)
        .set('Cookie', adminToken)
        .send();

      expect(approveRes.status).toBe(200);

      // Verify return status is cancelled
      const ret = await Return.findById(activeReturn._id);
      expect(ret.status).toBe('cancelled');

      // Verify batch inventory was restored to 100
      const currentBatch = await Batch.findById(batch._id);
      expect(currentBatch.availableQuantity).toBe(100);
    });
  });
});
