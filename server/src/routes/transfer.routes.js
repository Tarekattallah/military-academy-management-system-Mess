const express = require('express');
const transferController = require('../controllers/transfer.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const transferValidation = require('../validations/transfer.validation');
const requireGlobalApproval = require('../middlewares/requireGlobalApproval');

const router = express.Router();

router.use(authenticate);

router.post('/', authorize('transfers:create'), validate(transferValidation.create, 'body'), requireGlobalApproval('TRANSFER_CREATE'), transferController.create);
router.get('/', authorize('transfers:view'), validate(transferValidation.query, 'query'), transferController.list);
router.get('/:id', authorize('transfers:view'), transferController.getById);
router.post('/:id/cancel', authorize('transfers:delete'), validate(transferValidation.cancel, 'body'), requireGlobalApproval('TRANSFER_CANCEL'), transferController.cancel);

module.exports = router;
