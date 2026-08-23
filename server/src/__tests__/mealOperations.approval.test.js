/* eslint-env jest */
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');

const ApprovalRequest = require('../models/approvalRequest.model');
const Menu = require('../models/menu.model');
const Recipe = require('../models/recipe.model');
const Product = require('../models/product.model');
const Category = require('../models/category.model');
const Unit = require('../models/unit.model');
const { signToken } = require('../utils/jwt');
const env = require('../config/env');

const TEST_MONGO_URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/mmwms_test';

describe('Meal Operations - Global Approval Integration', () => {
  let adminId, messOfficerUserId;
  let adminToken, messOfficerToken;
  let product, unit, category;

  beforeAll(async () => {
    await mongoose.connect(TEST_MONGO_URI);
    await mongoose.connection.db.dropDatabase();

    // Users
    adminId = new mongoose.Types.ObjectId();
    messOfficerUserId = new mongoose.Types.ObjectId();

    await mongoose.connection.db.collection('users').insertMany([
      { _id: adminId, username: 'admin', displayName: 'Admin User', passwordHash: 'dummy' },
      { _id: messOfficerUserId, username: 'mess.officer', displayName: 'Mess Officer', passwordHash: 'dummy' },
    ]);

    adminToken = `${env.cookieName}=` + signToken({
      sub: adminId.toString(),
      username: 'admin',
      roles: [{ key: 'super_admin', name: 'Super Administrator' }],
      permissions: [
        'approval-requests:manage', 'approval-requests:view',
        'menus:create', 'menus:update', 'menus:view',
        'recipes:create', 'recipes:update', 'recipes:view',
        'reservations:create', 'reservations:view', 'reservations:release', 'reservations:consume',
        'meal-distributions:create', 'meal-distributions:view', 'meal-distributions:complete', 'meal-distributions:cancel'
      ]
    });

    messOfficerToken = `${env.cookieName}=` + signToken({
      sub: messOfficerUserId.toString(),
      username: 'mess.officer',
      roles: [{ key: 'mess_officer', name: 'Mess Officer' }],
      permissions: [
        'menus:create', 'menus:update', 'menus:view',
        'recipes:create', 'recipes:update', 'recipes:view',
        'reservations:create', 'reservations:view', 'reservations:release', 'reservations:consume',
        'meal-distributions:create', 'meal-distributions:view', 'meal-distributions:complete', 'meal-distributions:cancel'
      ]
    });

    category = await Category.create({ name: 'Vegetables', code: 'VEG01' });
    unit = await Unit.create({ name: 'KG', abbreviation: 'kg', category: 'weight' });
    product = await Product.create({ name: 'Tomato', code: 'P-TOMATO', category: category._id, unit: unit._id, unitPrice: 5 });
  });

  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  });

  beforeEach(async () => {
    await ApprovalRequest.deleteMany({});
  });

  describe('1. Recipe Creation Approval Flow', () => {
    const validRecipePayload = {
      name: 'Tomato Soup',
      yield: 50,
      items: []
    };

    beforeEach(() => {
      validRecipePayload.category = category._id.toString();
      validRecipePayload.items = [{
        product: product._id.toString(),
        quantity: 10,
        unit: unit._id.toString()
      }];
    });

    it('creates ApprovalRequest (202) for non-admin, executes on super admin approval', async () => {
      // 1. Submit by Mess Officer
      const submitRes = await request(app)
        .post('/api/v1/recipes')
        .set('Cookie', messOfficerToken)
        .send(validRecipePayload);

      expect(submitRes.status).toBe(202);
      expect(submitRes.body.isApprovalRequest).toBe(true);
      expect(submitRes.body.data.requestType).toBe('RECIPE_CREATE');

      let found = await Recipe.findOne({ name: 'Tomato Soup' });
      expect(found).toBeNull();

      // 2. Approve by Super Admin
      const approveRes = await request(app)
        .post(`/api/v1/approval-requests/${submitRes.body.data.publicId}/approve`)
        .set('Cookie', adminToken)
        .send();

      expect(approveRes.status).toBe(200);

      found = await Recipe.findOne({ name: 'Tomato Soup' });
      expect(found).not.toBeNull();
      expect(found.createdBy.toString()).toBe(messOfficerUserId.toString());
    });
  });

  describe('2. Menu Creation Approval Flow', () => {
    it('creates Menu via approval request', async () => {
      const soup = await Recipe.findOne({ name: 'Tomato Soup' });
      const menuPayload = {
        menuDate: '2026-09-01T00:00:00.000Z',
        mealType: 'lunch',
        items: [{
          recipe: soup._id.toString(),
          plannedServings: 150
        }]
      };

      const submitRes = await request(app)
        .post('/api/v1/menus')
        .set('Cookie', messOfficerToken)
        .send(menuPayload);

      expect(submitRes.status).toBe(202);
      expect(submitRes.body.data.requestType).toBe('MENU_CREATE');

      await request(app)
        .post(`/api/v1/approval-requests/${submitRes.body.data.publicId}/approve`)
        .set('Cookie', adminToken)
        .send();

      const found = await Menu.findOne({ mealType: 'lunch' });
      expect(found).not.toBeNull();
    });
  });
});
