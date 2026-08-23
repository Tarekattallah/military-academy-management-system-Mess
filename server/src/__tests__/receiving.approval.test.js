/* eslint-env jest */
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');

const ApprovalRequest = require('../models/approvalRequest.model');
const Receiving = require('../models/receiving.model');
const Batch = require('../models/batch.model');
const InventoryTransaction = require('../models/inventoryTransaction.model');
const PurchaseOrder = require('../models/purchaseOrder.model');
const Supplier = require('../models/supplier.model');
const Warehouse = require('../models/warehouse.model');
const Product = require('../models/product.model');
const Category = require('../models/category.model');
const Unit = require('../models/unit.model');
const { signToken } = require('../utils/jwt');
const env = require('../config/env');
const DailyClosing = require('../models/dailyClosing.model');

const TEST_MONGO_URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/mmwms_test';

describe('Receiving Create - Global Approval Integration', () => {
  let adminId, storeKeeperUserId, anotherUserId;
  let adminToken, storeKeeperToken, anotherUserToken;
  let supplier, warehouse, product, po;
  let validReceivingPayload;

  beforeAll(async () => {
    await mongoose.connect(TEST_MONGO_URI);
    await mongoose.connection.db.dropDatabase();

    // Users
    adminId = new mongoose.Types.ObjectId();
    storeKeeperUserId = new mongoose.Types.ObjectId();
    anotherUserId = new mongoose.Types.ObjectId();

    await mongoose.connection.db.collection('users').insertMany([
      { _id: adminId, username: 'admin', displayName: 'Admin User', passwordHash: 'dummy' },
      { _id: storeKeeperUserId, username: 'store.keeper', displayName: 'Store Keeper', passwordHash: 'dummy' },
      { _id: anotherUserId, username: 'mess.officer', displayName: 'Mess Officer', passwordHash: 'dummy' },
    ]);

    adminToken = `${env.cookieName}=` + signToken({
      sub: adminId.toString(),
      username: 'admin',
      roles: [{ key: 'super_admin', name: 'Super Administrator' }],
      permissions: ['approval-requests:manage', 'approval-requests:view', 'receiving:create', 'receiving:delete']
    });

    storeKeeperToken = `${env.cookieName}=` + signToken({
      sub: storeKeeperUserId.toString(),
      username: 'store.keeper',
      roles: [{ key: 'store_keeper', name: 'Store Keeper' }],
      permissions: ['receiving:create', 'receiving:delete']
    });

    anotherUserToken = `${env.cookieName}=` + signToken({
      sub: anotherUserId.toString(),
      username: 'mess.officer',
      roles: [{ key: 'mess_officer', name: 'Mess Officer' }],
      permissions: [] // No permissions!
    });

    // Reference Data
    supplier = await Supplier.create({ name: 'Test Supplier', code: 'S01', contactPerson: 'John', email: 'j@example.com', phone: '123' });
    warehouse = await Warehouse.create({ name: 'Main WH', code: 'W01', location: 'Main' });
    
    const category = await Category.create({ name: 'Food', code: 'F01' });
    const unit = await Unit.create({ name: 'KG', abbreviation: 'kg', category: 'weight' });
    product = await Product.create({ name: 'Rice', code: 'P01', category: category._id, unit: unit._id });

    // Purchase Order
    po = await PurchaseOrder.create({
      orderNumber: 'PO-001',
      supplier: supplier._id,
      warehouse: warehouse._id,
      poDate: new Date(),
      status: 'approved',
      items: [{
        product: product._id,
        unit: unit._id,
        quantity: 100,
        unitPrice: 5,
        totalPrice: 500,
        receivedQuantity: 0,
        remainingQuantity: 100
      }],
      totalAmount: 500,
      createdBy: adminId
    });

    validReceivingPayload = {
      purchaseOrder: po._id.toString(),
      supplier: supplier._id.toString(),
      warehouse: warehouse._id.toString(),
      receivingDate: new Date().toISOString(),
      items: [{
        product: product._id.toString(),
        quantity: 50,
        unitCost: 5,
        batchNumber: 'B001'
      }]
    };
  });

  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  });

  beforeEach(async () => {
    // Clear out receiving/approval specific data
    await ApprovalRequest.deleteMany({});
    await Receiving.deleteMany({});
    await Batch.deleteMany({});
    await InventoryTransaction.deleteMany({});
    
    // Reset PO correctly by fetching it first to avoid version or modification tracking issues
    const freshPo = await PurchaseOrder.findById(po._id);
    freshPo.status = 'approved';
    freshPo.items[0].receivedQuantity = 0;
    freshPo.items[0].remainingQuantity = 100;
    freshPo.markModified('items');
    await freshPo.save();
    
    // Clear freeze
    await DailyClosing.deleteMany({});
  });

  it('1. Super Admin direct Receiving -> success, no ApprovalRequest', async () => {
    await request(app)
      .post('/api/v1/receiving')
      .set('Cookie', adminToken)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(validReceivingPayload);

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);

    const requests = await ApprovalRequest.find();
    expect(requests.length).toBe(0);

    const receivings = await Receiving.find();
    expect(receivings.length).toBe(1);
    
    const batches = await Batch.find();
    expect(batches.length).toBe(1);
  });

  it('2, 3, 4, 5. Authorized non-admin creates Receiving -> 202, no inventory mutated', async () => {
    await request(app)
      .post('/api/v1/receiving')
      .set('Cookie', storeKeeperToken)
      .set('Authorization', `Bearer ${storeKeeperToken}`)
      .send(validReceivingPayload);

    expect(res.statusCode).toBe(202);
    expect(res.body.isApprovalRequest).toBe(true);
    expect(res.body.data.requestType).toBe('RECEIVING_CREATE');

    // Verification 3, 4, 5: No mutations
    const receivings = await Receiving.find();
    expect(receivings.length).toBe(0);
    const batches = await Batch.find();
    expect(batches.length).toBe(0);
    const tx = await InventoryTransaction.find();
    expect(tx.length).toBe(0);
  });

  it('6, 14. Unauthorized user attempts Receiving -> 403', async () => {
    await request(app)
      .post('/api/v1/receiving')
      .set('Cookie', anotherUserToken)
      .set('Authorization', `Bearer ${anotherUserToken}`)
      .send(validReceivingPayload);

    expect(res.statusCode).toBe(403);
    const requests = await ApprovalRequest.find();
    expect(requests.length).toBe(0);
  });

  it('7, 8. Super Admin approves pending RECEIVING_CREATE -> exactly one Receiving', async () => {
    // 1. Store keeper submits
    const subRes = await request(app)
      .post('/api/v1/receiving')
      .set('Cookie', storeKeeperToken)
      .set('Authorization', `Bearer ${storeKeeperToken}`)
      .send(validReceivingPayload);
    const pendingReqId = subRes.body.data.publicId;

    // 2. Admin approves
    const appRes = await request(app)
      .post(`/api/v1/approval-requests/${pendingReqId}/approve`)
      .set('Cookie', adminToken)
      .set('Authorization', `Bearer ${adminToken}`);
    
    expect(appRes.statusCode).toBe(200);
    expect(appRes.body.data.status).toBe('EXECUTED');

    // 3. Verify exactly one Receiving
    const receivings = await Receiving.find();
    expect(receivings.length).toBe(1);
    expect(receivings[0].createdBy.toString()).toBe(storeKeeperUserId.toString()); // original requester preserved

    const batches = await Batch.find();
    expect(batches.length).toBe(1);
    expect(batches[0].initialQuantity).toBe(50);
  });

  it('9. Reject request -> no Receiving created', async () => {
    const subRes = await request(app)
      .post('/api/v1/receiving')
      .set('Cookie', storeKeeperToken)
      .set('Authorization', `Bearer ${storeKeeperToken}`)
      .send(validReceivingPayload);
    
    const pendingReqId = subRes.body.data.publicId;
    const rejRes = await request(app)
      .post(`/api/v1/approval-requests/${pendingReqId}/reject`)
      .set('Cookie', adminToken)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Rejected by admin' });
      
    expect(rejRes.statusCode).toBe(200);
    const receivings = await Receiving.find();
    expect(receivings.length).toBe(0);
  });

  it('10. Cancel request -> no Receiving created', async () => {
    const subRes = await request(app)
      .post('/api/v1/receiving')
      .set('Cookie', storeKeeperToken)
      .set('Authorization', `Bearer ${storeKeeperToken}`)
      .send(validReceivingPayload);
    
    const pendingReqId = subRes.body.data.publicId;
    const canRes = await request(app)
      .post(`/api/v1/approval-requests/${pendingReqId}/cancel`)
      .set('Cookie', storeKeeperToken)
      .set('Authorization', `Bearer ${storeKeeperToken}`);
      
    expect(canRes.statusCode).toBe(200);
    const receivings = await Receiving.find();
    expect(receivings.length).toBe(0);
  });

  it('11. Frozen day before approval -> approval execution fails safely', async () => {
    const subRes = await request(app)
      .post('/api/v1/receiving')
      .set('Cookie', storeKeeperToken)
      .set('Authorization', `Bearer ${storeKeeperToken}`)
      .send(validReceivingPayload);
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
    
    expect(appRes.statusCode).toBe(403); // Forbidden because of freeze
    // Wait, the controller returns the error safely? No, the service throws, our controller catches it.
    
    const reqAfter = await ApprovalRequest.findOne({ publicId: pendingReqId });
    expect(reqAfter.status).toBe('FAILED');
    expect(reqAfter.executionResult).toContain('Operational day is frozen');

    const receivings = await Receiving.find();
    expect(receivings.length).toBe(0);
  });

  it('12. Double approval -> execution at most once', async () => {
    const subRes = await request(app)
      .post('/api/v1/receiving')
      .set('Cookie', storeKeeperToken)
      .set('Authorization', `Bearer ${storeKeeperToken}`)
      .send(validReceivingPayload);
    const pendingReqId = subRes.body.data.publicId;

    const [res1, res2] = await Promise.all([
      request(app).post(`/api/v1/approval-requests/${pendingReqId}/approve`).set('Cookie', adminToken).set('Authorization', `Bearer ${adminToken}`),
      request(app).post(`/api/v1/approval-requests/${pendingReqId}/approve`).set('Cookie', adminToken).set('Authorization', `Bearer ${adminToken}`)
    ]);

    expect([res1.statusCode, res2.statusCode]).toContain(200);
    expect([res1.statusCode, res2.statusCode]).toContain(400); // One fails because it's no longer pending
    
    const receivings = await Receiving.find();
    expect(receivings.length).toBe(1); // Only one execution
  });

  it('13. Invalid/stale payload -> safe failure, no partial mutation', async () => {
    const subRes = await request(app)
      .post('/api/v1/receiving')
      .set('Cookie', storeKeeperToken)
      .set('Authorization', `Bearer ${storeKeeperToken}`)
      .send(validReceivingPayload);
    const pendingReqId = subRes.body.data.publicId;

    // Change PO state so it's stale (e.g. status = closed or quantity = 0)
    po.status = 'fully_received';
    await po.save();

    const appRes = await request(app)
      .post(`/api/v1/approval-requests/${pendingReqId}/approve`)
      .set('Cookie', adminToken)
      .set('Authorization', `Bearer ${adminToken}`);
    
    expect(appRes.statusCode).toBe(400); // Service rejects

    const reqAfter = await ApprovalRequest.findOne({ publicId: pendingReqId });
    expect(reqAfter.status).toBe('FAILED');
    
    const receivings = await Receiving.find();
    expect(receivings.length).toBe(0);
  });

  describe('Receiving Cancel - Global Approval Integration', () => {
    let existingReceiving;
    
    beforeEach(async () => {
      await request(app)
        .post('/api/v1/receiving')
        .set('Cookie', adminToken)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validReceivingPayload);
      
      const receivings = await Receiving.find();
      existingReceiving = receivings[0];
    });

    it('Super Admin direct cancel -> success', async () => {
      await request(app)
        .post(`/api/v1/receiving/${existingReceiving._id}/cancel`)
        .set('Cookie', adminToken)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Mistake' });

      expect(res.statusCode).toBe(200);
      const reqs = await ApprovalRequest.find();
      expect(reqs.length).toBe(0);
      
      const updated = await Receiving.findById(existingReceiving._id);
      expect(updated.status).toBe('cancelled');
    });

    it('Authorized non-admin cancel -> 202', async () => {
      await request(app)
        .post(`/api/v1/receiving/${existingReceiving._id}/cancel`)
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`)
        .send({ reason: 'Mistake' });

      expect(res.statusCode).toBe(202);
      expect(res.body.isApprovalRequest).toBe(true);

      const updated = await Receiving.findById(existingReceiving._id);
      expect(updated.status).toBe('completed'); // Not cancelled yet
    });

    it('Super Admin approves pending cancel -> executes exactly once', async () => {
      const subRes = await request(app)
        .post(`/api/v1/receiving/${existingReceiving._id}/cancel`)
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`)
        .send({ reason: 'Mistake' });
      
      const pendingReqId = subRes.body.data.publicId;

      const appRes = await request(app)
        .post(`/api/v1/approval-requests/${pendingReqId}/approve`)
        .set('Cookie', adminToken)
        .set('Authorization', `Bearer ${adminToken}`);
      
      expect(appRes.statusCode).toBe(200);
      
      const updated = await Receiving.findById(existingReceiving._id);
      expect(updated.status).toBe('cancelled');
    });

    it('Reject pending cancel -> no cancellation', async () => {
      const subRes = await request(app)
        .post(`/api/v1/receiving/${existingReceiving._id}/cancel`)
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
      
      const updated = await Receiving.findById(existingReceiving._id);
      expect(updated.status).toBe('completed');
    });

    it('Requester cancels pending cancel -> no cancellation', async () => {
      const subRes = await request(app)
        .post(`/api/v1/receiving/${existingReceiving._id}/cancel`)
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`)
        .send({ reason: 'Mistake' });
      
      const pendingReqId = subRes.body.data.publicId;

      const appRes = await request(app)
        .post(`/api/v1/approval-requests/${pendingReqId}/cancel`)
        .set('Cookie', storeKeeperToken)
        .set('Authorization', `Bearer ${storeKeeperToken}`);
      
      expect(appRes.statusCode).toBe(200);
      
      const updated = await Receiving.findById(existingReceiving._id);
      expect(updated.status).toBe('completed');
    });

    it('Unauthorized user cancel -> 403', async () => {
      await request(app)
        .post(`/api/v1/receiving/${existingReceiving._id}/cancel`)
        .set('Cookie', anotherUserToken)
        .set('Authorization', `Bearer ${anotherUserToken}`)
        .send({ reason: 'Mistake' });

      expect(res.statusCode).toBe(403);
    });
  });
});
