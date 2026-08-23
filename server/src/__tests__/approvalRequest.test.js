/* eslint-env jest */
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');
const ApprovalRequest = require('../models/approvalRequest.model');

const { signToken } = require('../utils/jwt');
const env = require('../config/env');

const TEST_MONGO_URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/mmwms_test';

let adminToken = '';
let storeKeeperToken = '';
let storeKeeperUserId = null;
let anotherUserToken = '';
let anotherUserId = null;

let pendingReqId = '';
let anotherReqId = '';

describe('Approval Request Workflow - Phase 2 API', () => {
  beforeAll(async () => {
    await mongoose.connect(TEST_MONGO_URI);
    await mongoose.connection.db.dropDatabase();

    const adminId = new mongoose.Types.ObjectId();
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
      permissions: ['approval-requests:manage', 'approval-requests:view']
    });

    storeKeeperToken = `${env.cookieName}=` + signToken({
      sub: storeKeeperUserId.toString(),
      username: 'store.keeper',
      roles: [{ key: 'store_keeper', name: 'Store Keeper' }],
      permissions: []
    });

    anotherUserToken = `${env.cookieName}=` + signToken({
      sub: anotherUserId.toString(),
      username: 'mess.officer',
      roles: [{ key: 'mess_officer', name: 'Mess Officer' }],
      permissions: []
    });

    // Create mock requests directly in DB
    const req1 = await ApprovalRequest.create({
      requestType: 'TEST_OPERATION',
      module: 'TEST',
      requestedBy: storeKeeperUserId,
      payload: { test: true }
    });
    pendingReqId = req1.publicId;

    const req2 = await ApprovalRequest.create({
      requestType: 'TEST_OPERATION_2',
      module: 'TEST',
      requestedBy: anotherUserId,
      payload: { test: true }
    });
    anotherReqId = req2.publicId;
  });

  afterAll(async () => {
    await ApprovalRequest.deleteMany({ module: 'TEST' });
    await mongoose.disconnect();
  });

  describe('Listing and Viewing', () => {
    it('Super Admin can list all requests', async () => {
      const res = await request(app).get('/api/v1/approval-requests').set('Cookie', adminToken).set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.data.length).toBeGreaterThanOrEqual(2);
    });

    it('Normal user can list own requests only', async () => {
      const res = await request(app).get('/api/v1/approval-requests').set('Cookie', storeKeeperToken).set('Authorization', `Bearer ${storeKeeperToken}`);
      expect(res.statusCode).toBe(200);
      const allOwned = res.body.data.every(r => r.requestedBy._id.toString() === storeKeeperUserId.toString());
      expect(allOwned).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    });

    it('Normal user cannot view another user\'s request details', async () => {
      const res = await request(app).get(`/api/v1/approval-requests/${anotherReqId}`).set('Cookie', storeKeeperToken).set('Authorization', `Bearer ${storeKeeperToken}`);
      expect(res.statusCode).toBe(403);
    });
  });

  describe('Rejecting', () => {
    it('Non-admin cannot reject', async () => {
      const res = await request(app).post(`/api/v1/approval-requests/${anotherReqId}/reject`).send({ reason: 'No' }).set('Cookie', storeKeeperToken).set('Authorization', `Bearer ${storeKeeperToken}`);
      expect(res.statusCode).toBe(403);
    });

    it('Super Admin can reject', async () => {
      const res = await request(app).post(`/api/v1/approval-requests/${anotherReqId}/reject`).send({ reason: 'Denied by Admin' }).set('Cookie', adminToken).set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.data.status).toBe('REJECTED');
      expect(res.body.data.rejectionReason).toBe('Denied by Admin');
    });

    it('Cannot reject an already processed request', async () => {
      const res = await request(app).post(`/api/v1/approval-requests/${anotherReqId}/reject`).send({ reason: 'Again' }).set('Cookie', adminToken).set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(400); // Not pending
    });
  });

  describe('Cancelling', () => {
    let cancelReqId = '';
    beforeAll(async () => {
      const r = await ApprovalRequest.create({
        requestType: 'TEST_CANCEL', module: 'TEST', requestedBy: storeKeeperUserId, payload: {}
      });
      cancelReqId = r.publicId;
    });

    it('Requester cannot cancel another user\'s request', async () => {
      const res = await request(app).post(`/api/v1/approval-requests/${cancelReqId}/cancel`).set('Cookie', anotherUserToken).set('Authorization', `Bearer ${anotherUserToken}`);
      expect(res.statusCode).toBe(403);
    });

    it('Requester can cancel own pending request', async () => {
      const res = await request(app).post(`/api/v1/approval-requests/${cancelReqId}/cancel`).set('Cookie', storeKeeperToken).set('Authorization', `Bearer ${storeKeeperToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.data.status).toBe('CANCELLED');
    });
  });

  describe('Approving', () => {
    it('Non-admin cannot approve', async () => {
      const res = await request(app).post(`/api/v1/approval-requests/${pendingReqId}/approve`).set('Cookie', storeKeeperToken).set('Authorization', `Bearer ${storeKeeperToken}`);
      expect(res.statusCode).toBe(403);
    });

    it('Super Admin approval fails safely for unknown requestType', async () => {
      const res = await request(app).post(`/api/v1/approval-requests/${pendingReqId}/approve`).set('Cookie', adminToken).set('Authorization', `Bearer ${adminToken}`);
      // It should return 500 based on our service throwing AppError('Handler not found', 500)
      expect(res.statusCode).toBe(500); 
      
      // Let's check the status is FAILED in db
      const dbReq = await ApprovalRequest.findOne({ publicId: pendingReqId });
      expect(dbReq.status).toBe('FAILED');
    });

    it('Cannot approve an already processed request', async () => {
      const res = await request(app).post(`/api/v1/approval-requests/${pendingReqId}/approve`).set('Cookie', adminToken).set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(400); // Because it is now FAILED, not PENDING
    });
  });
});
