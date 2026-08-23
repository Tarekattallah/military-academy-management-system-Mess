const express = require('express');
const approvalRequestController = require('../controllers/approvalRequest.controller');
const validate = require('../middlewares/validate');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const approvalValidation = require('../validations/approvalRequest.validation');

const router = express.Router();

router.use(authenticate);

// View routes (Broad enough for all authenticated users; ownership enforced in controller)
router.get(
  '/',
  validate(approvalValidation.query, 'query'),
  approvalRequestController.list
);

router.get(
  '/:publicId',
  approvalRequestController.getById
);

// Cancel (Only original requester, enforced in service)
router.post(
  '/:publicId/cancel',
  approvalRequestController.cancel
);

// Manage routes (Strictly Super Administrator)
router.post(
  '/:publicId/approve',
  authorize('approval-requests:manage'),
  approvalRequestController.approve
);

router.post(
  '/:publicId/reject',
  authorize('approval-requests:manage'),
  validate(approvalValidation.reject, 'body'),
  approvalRequestController.reject
);

module.exports = router;
