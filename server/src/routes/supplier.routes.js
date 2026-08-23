const express = require('express');
const supplierController = require('../controllers/supplier.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const supplierValidation = require('../validations/supplier.validation');
const requireGlobalApproval = require('../middlewares/requireGlobalApproval');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('suppliers:view'), supplierController.list);
router.get('/:id', authorize('suppliers:view'), supplierController.getById);
router.post('/', authorize('suppliers:create'), validate(supplierValidation.create), requireGlobalApproval('SUPPLIER_CREATE'), supplierController.create);
router.patch('/:id', authorize('suppliers:update'), validate(supplierValidation.update), requireGlobalApproval('SUPPLIER_UPDATE'), supplierController.update);
router.delete('/:id', authorize('suppliers:delete'), requireGlobalApproval('SUPPLIER_DELETE'), supplierController.remove);

module.exports = router;
