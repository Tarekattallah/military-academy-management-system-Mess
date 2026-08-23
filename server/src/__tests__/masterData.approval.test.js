/* eslint-env jest */
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');

const ApprovalRequest = require('../models/approvalRequest.model');
const Product = require('../models/product.model');
const Category = require('../models/category.model');
const Unit = require('../models/unit.model');
const Supplier = require('../models/supplier.model');
const Warehouse = require('../models/warehouse.model');
const { signToken } = require('../utils/jwt');
const env = require('../config/env');

const TEST_MONGO_URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/mmwms_test';

describe('Master Data - Global Approval Integration', () => {
  let adminId, storeKeeperUserId;
  let adminToken, storeKeeperToken;
  let category, unit;

  beforeAll(async () => {
    await mongoose.connect(TEST_MONGO_URI);
    await mongoose.connection.db.dropDatabase();

    // Users
    adminId = new mongoose.Types.ObjectId();
    storeKeeperUserId = new mongoose.Types.ObjectId();

    await mongoose.connection.db.collection('users').insertMany([
      { _id: adminId, username: 'admin', displayName: 'Admin User', passwordHash: 'dummy' },
      { _id: storeKeeperUserId, username: 'store.keeper', displayName: 'Store Keeper', passwordHash: 'dummy' },
    ]);

    adminToken = `${env.cookieName}=` + signToken({
      sub: adminId.toString(),
      username: 'admin',
      roles: [{ key: 'super_admin', name: 'Super Administrator' }],
      permissions: [
        'approval-requests:manage', 'approval-requests:view',
        'products:create', 'products:update', 'products:delete', 'products:view',
        'categories:create', 'categories:update', 'categories:delete', 'categories:view',
        'units:create', 'units:update', 'units:delete', 'units:view',
        'suppliers:create', 'suppliers:update', 'suppliers:delete', 'suppliers:view',
        'warehouses:create', 'warehouses:update', 'warehouses:delete', 'warehouses:view',
      ]
    });

    storeKeeperToken = `${env.cookieName}=` + signToken({
      sub: storeKeeperUserId.toString(),
      username: 'store.keeper',
      roles: [{ key: 'store_keeper', name: 'Store Keeper' }],
      permissions: [
        'products:create', 'products:update', 'products:delete', 'products:view',
        'categories:create', 'categories:update', 'categories:delete', 'categories:view',
        'units:create', 'units:update', 'units:delete', 'units:view',
        'suppliers:create', 'suppliers:update', 'suppliers:delete', 'suppliers:view',
        'warehouses:create', 'warehouses:update', 'warehouses:delete', 'warehouses:view',
      ]
    });

    category = await Category.create({ name: 'Dry Goods', code: 'DG01' });
    unit = await Unit.create({ name: 'KG', abbreviation: 'kg', category: 'weight' });
    supplier = await Supplier.create({ name: 'Al-Madina Suppliers', code: 'AMS01' });
    warehouse = await Warehouse.create({ name: 'Main Depot', code: 'MD01', location: 'Section A' });
  });

  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  });

  beforeEach(async () => {
    await ApprovalRequest.deleteMany({});
  });

  describe('1. Product Creation Approval Flow', () => {
    const productData = {
      name: 'Olive Oil',
      category: '',
      unit: '',
      unitPrice: 50,
      sku: 'SKU-OIL-01'
    };

    beforeEach(() => {
      productData.category = category._id.toString();
      productData.unit = unit._id.toString();
    });

    it('non-admin creates ApprovalRequest (202), executes only on super admin approval', async () => {
      // 1. Non-admin request
      const submitRes = await request(app)
        .post('/api/v1/products')
        .set('Cookie', storeKeeperToken)
        .send(productData);

      expect(submitRes.status).toBe(202);
      expect(submitRes.body.isApprovalRequest).toBe(true);
      expect(submitRes.body.data.requestType).toBe('PRODUCT_CREATE');

      // Ensure product not in DB yet
      let found = await Product.findOne({ name: 'Olive Oil' });
      expect(found).toBeNull();

      // 2. Super Admin approves
      const approveRes = await request(app)
        .post(`/api/v1/approval-requests/${submitRes.body.data.publicId}/approve`)
        .set('Cookie', adminToken)
        .send();

      expect(approveRes.status).toBe(200);

      // Product is now created
      found = await Product.findOne({ name: 'Olive Oil' });
      expect(found).not.toBeNull();
      expect(found.sku).toBe('SKU-OIL-01');
    });
  });

  describe('2. Category, Unit, Supplier, Warehouse Creation Approval Flow', () => {
    it('creates Category via approval request', async () => {
      const res = await request(app)
        .post('/api/v1/categories')
        .set('Cookie', storeKeeperToken)
        .send({ name: 'Spices', description: 'Fresh spices' });

      expect(res.status).toBe(202);

      await request(app)
        .post(`/api/v1/approval-requests/${res.body.data.publicId}/approve`)
        .set('Cookie', adminToken)
        .send();

      const found = await Category.findOne({ name: 'Spices' });
      expect(found).not.toBeNull();
    });

    it('creates Unit via approval request', async () => {
      const res = await request(app)
        .post('/api/v1/units')
        .set('Cookie', storeKeeperToken)
        .send({ name: 'Liter', abbreviation: 'l', category: 'volume' });

      expect(res.status).toBe(202);

      await request(app)
        .post(`/api/v1/approval-requests/${res.body.data.publicId}/approve`)
        .set('Cookie', adminToken)
        .send();

      const found = await Unit.findOne({ name: 'Liter' });
      expect(found).not.toBeNull();
    });

    it('creates Supplier via approval request', async () => {
      const res = await request(app)
        .post('/api/v1/suppliers')
        .set('Cookie', storeKeeperToken)
        .send({ name: 'Delta Foods', code: 'DELTA-01' });

      expect(res.status).toBe(202);

      await request(app)
        .post(`/api/v1/approval-requests/${res.body.data.publicId}/approve`)
        .set('Cookie', adminToken)
        .send();

      const found = await Supplier.findOne({ name: 'Delta Foods' });
      expect(found).not.toBeNull();
    });

    it('creates Warehouse via approval request', async () => {
      const res = await request(app)
        .post('/api/v1/warehouses')
        .set('Cookie', storeKeeperToken)
        .send({ name: 'Cold Storage', code: 'COLD-01', location: 'Basement' });

      expect(res.status).toBe(202);

      await request(app)
        .post(`/api/v1/approval-requests/${res.body.data.publicId}/approve`)
        .set('Cookie', adminToken)
        .send();

      const found = await Warehouse.findOne({ name: 'Cold Storage' });
      expect(found).not.toBeNull();
    });
  });
});
