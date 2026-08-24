/* eslint-env jest */
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');
const ApprovalRequest = require('../models/approvalRequest.model');
const Batch = require('../models/batch.model');
const Product = require('../models/product.model');
const Warehouse = require('../models/warehouse.model');
const { signToken } = require('../utils/jwt');
const env = require('../config/env');

const TEST_MONGO_URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/mmwms_test';

let adminToken = '';
let storeKeeperToken = '';
let storeKeeperUserId = null;
let messOfficerToken = '';
let messOfficerUserId = null;
let warehouseId = null;
let productId = null;

describe('Global Notification System - Targeted & Role-Aware Tests', () => {
  beforeAll(async () => {
    await mongoose.connect(TEST_MONGO_URI);
    await mongoose.connection.db.dropDatabase();

    const adminId = new mongoose.Types.ObjectId();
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
      roles: ['Super Administrator'],
      permissions: ['approval-requests:manage', 'batches:view', 'inventory-transactions:view']
    });

    storeKeeperToken = `${env.cookieName}=` + signToken({
      sub: storeKeeperUserId.toString(),
      username: 'store.keeper',
      roles: ['Store Keeper'],
      permissions: ['batches:view', 'inventory-transactions:view']
    });

    messOfficerToken = `${env.cookieName}=` + signToken({
      sub: messOfficerUserId.toString(),
      username: 'mess.officer',
      roles: ['Mess Officer'],
      permissions: ['meals:view']
    });

    // Create Category, Unit, Warehouse & Product
    const Category = require('../models/category.model');
    const Unit = require('../models/unit.model');

    const cat = await Category.create({ name: 'حبوب وبقوليات', isActive: true });
    const u = await Unit.create({ name: 'كيلوغرام', abbreviation: 'كجم', category: 'weight', isActive: true });

    const wh = await Warehouse.create({ name: 'المستودع الرئيسي', code: 'WH-MAIN', isActive: true });
    warehouseId = wh._id;

    const pr = await Product.create({
      name: 'أرز بسمتي',
      sku: 'RICE-01',
      category: cat._id,
      unit: u._id,
      unitPrice: 50,
      minStockLevel: 10,
      isActive: true,
    });
    productId = pr._id;
  });

  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  });

  test('1. Super Admin sees PENDING approval requests, but normal users do NOT see others requests', async () => {
    // Create an approval request submitted by store keeper
    const ar1 = await ApprovalRequest.create({
      requestType: 'RECEIVING_CREATE',
      module: 'receiving',
      requestedBy: storeKeeperUserId,
      payload: { test: 123 },
      status: 'PENDING',
    });

    // Admin checks notifications
    const adminRes = await request(app)
      .get('/api/v1/notifications')
      .set('Cookie', adminToken);

    expect(adminRes.status).toBe(200);
    const adminNotifs = adminRes.body.data;
    const adminPending = adminNotifs.find((n) => n.id === `ar-pending-${ar1._id}`);
    expect(adminPending).toBeDefined();
    expect(adminPending.category).toBe('approvals');
    expect(adminPending.link).toBe('/approval-requests');
    expect(adminPending.title).toBe('طلب موافقة جديد');

    // Store Keeper checks notifications -> sees "تم إرسال طلب للموافقة" for their own request
    const skRes = await request(app)
      .get('/api/v1/notifications')
      .set('Cookie', storeKeeperToken);

    expect(skRes.status).toBe(200);
    const skNotifs = skRes.body.data;
    const skMyPending = skNotifs.find((n) => n.id === `ar-my-pending-${ar1._id}`);
    expect(skMyPending).toBeDefined();
    expect(skMyPending.title).toBe('تم إرسال طلب للموافقة');
    expect(skMyPending.link).toBe('/my-requests');

    // Mess Officer checks notifications -> MUST NOT see Store Keeper's approval request!
    const moRes = await request(app)
      .get('/api/v1/notifications')
      .set('Cookie', messOfficerToken);

    expect(moRes.status).toBe(200);
    const moNotifs = moRes.body.data;
    const moLeak = moNotifs.find((n) => n.id.includes(ar1._id.toString()));
    expect(moLeak).toBeUndefined();
  });

  test('2. Requester receives EXECUTED notification when request is approved', async () => {
    const ar2 = await ApprovalRequest.create({
      requestType: 'WASTE_CREATE',
      module: 'waste',
      requestedBy: storeKeeperUserId,
      payload: { reason: 'damaged' },
      status: 'EXECUTED',
      reviewedAt: new Date(),
    });

    const skRes = await request(app)
      .get('/api/v1/notifications')
      .set('Cookie', storeKeeperToken);

    expect(skRes.status).toBe(200);
    const executedNotif = skRes.body.data.find((n) => n.id === `ar-my-executed-${ar2._id}`);
    expect(executedNotif).toBeDefined();
    expect(executedNotif.type).toBe('success');
    expect(executedNotif.title).toBe('تمت الموافقة على الطلب');
    expect(executedNotif.link).toBe('/my-requests');
  });

  test('3. Requester receives REJECTED notification with reason', async () => {
    const ar3 = await ApprovalRequest.create({
      requestType: 'TRANSFER_CREATE',
      module: 'transfers',
      requestedBy: storeKeeperUserId,
      payload: { reason: 'transfer test' },
      status: 'REJECTED',
      rejectionReason: 'غير مطابق للمواصفات',
      reviewedAt: new Date(),
    });

    const skRes = await request(app)
      .get('/api/v1/notifications')
      .set('Cookie', storeKeeperToken);

    expect(skRes.status).toBe(200);
    const rejectedNotif = skRes.body.data.find((n) => n.id === `ar-my-rejected-${ar3._id}`);
    expect(rejectedNotif).toBeDefined();
    expect(rejectedNotif.type).toBe('error');
    expect(rejectedNotif.title).toBe('تم رفض الطلب');
    expect(rejectedNotif.message).toContain('غير مطابق للمواصفات');
    expect(rejectedNotif.link).toBe('/my-requests');
  });

  test('4. Requester receives CANCELLED and FAILED notifications', async () => {
    const arCancelled = await ApprovalRequest.create({
      requestType: 'RETURN_CREATE',
      module: 'returns',
      requestedBy: storeKeeperUserId,
      payload: {},
      status: 'CANCELLED',
    });

    const arFailed = await ApprovalRequest.create({
      requestType: 'STOCK_COUNT_CREATE',
      module: 'stock-counts',
      requestedBy: storeKeeperUserId,
      payload: {},
      status: 'FAILED',
    });

    const skRes = await request(app)
      .get('/api/v1/notifications')
      .set('Cookie', storeKeeperToken);

    expect(skRes.status).toBe(200);
    const cancelledNotif = skRes.body.data.find((n) => n.id === `ar-my-cancelled-${arCancelled._id}`);
    expect(cancelledNotif).toBeDefined();
    expect(cancelledNotif.title).toBe('تم إلغاء الطلب');

    const failedNotif = skRes.body.data.find((n) => n.id === `ar-my-failed-${arFailed._id}`);
    expect(failedNotif).toBeDefined();
    expect(failedNotif.type).toBe('error');
    expect(failedNotif.title).toBe('فشل تنفيذ الطلب');
  });

  test('5. Inventory notifications are visible only to authorized users', async () => {
    // Create an expired batch
    const expiredDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const expiredBatch = await Batch.create({
      batchNumber: 'BATCH-EXP-01',
      product: productId,
      warehouse: warehouseId,
      initialQuantity: 100,
      availableQuantity: 50,
      expiryDate: expiredDate,
      status: 'active',
    });

    // Store Keeper (has batches:view) receives expired batch alert
    const skRes = await request(app)
      .get('/api/v1/notifications')
      .set('Cookie', storeKeeperToken);

    expect(skRes.status).toBe(200);
    const expNotif = skRes.body.data.find((n) => n.id === `expired-${expiredBatch._id}`);
    expect(expNotif).toBeDefined();
    expect(expNotif.type).toBe('error');
    expect(expNotif.category).toBe('inventory');

    // Mess Officer (does NOT have batches:view or inventory-transactions:view) does not receive warehouse batch alerts
    const moRes = await request(app)
      .get('/api/v1/notifications')
      .set('Cookie', messOfficerToken);

    expect(moRes.status).toBe(200);
    const moExp = moRes.body.data.find((n) => n.id === `expired-${expiredBatch._id}`);
    expect(moExp).toBeUndefined();
  });
});
