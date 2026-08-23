const express = require('express');
const warehouseController = require('../controllers/warehouse.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const warehouseValidation = require('../validations/warehouse.validation');
const requireGlobalApproval = require('../middlewares/requireGlobalApproval');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('warehouses:view'), warehouseController.list);
router.get('/:id', authorize('warehouses:view'), warehouseController.getById);
router.post('/', authorize('warehouses:create'), validate(warehouseValidation.create), requireGlobalApproval('WAREHOUSE_CREATE'), warehouseController.create);
router.patch('/:id', authorize('warehouses:update'), validate(warehouseValidation.update), requireGlobalApproval('WAREHOUSE_UPDATE'), warehouseController.update);
router.delete('/:id', authorize('warehouses:delete'), requireGlobalApproval('WAREHOUSE_DELETE'), warehouseController.remove);

module.exports = router;
