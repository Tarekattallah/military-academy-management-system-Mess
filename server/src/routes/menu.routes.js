const express = require('express');
const menuController = require('../controllers/menu.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const menuValidation = require('../validations/menu.validation');
const requireGlobalApproval = require('../middlewares/requireGlobalApproval');

const router = express.Router();

router.use(authenticate);

router.post('/', authorize('menus:create'), validate(menuValidation.create, 'body'), requireGlobalApproval('MENU_CREATE'), menuController.create);
router.get('/', authorize('menus:view'), validate(menuValidation.query, 'query'), menuController.list);
router.get('/:id', authorize('menus:view'), menuController.getById);
router.put('/:id', authorize('menus:update'), validate(menuValidation.update, 'body'), requireGlobalApproval('MENU_UPDATE'), menuController.update);
router.patch('/:id/status', authorize('menus:update'), validate(menuValidation.statusUpdate, 'body'), requireGlobalApproval('MENU_STATUS'), menuController.updateStatus);

module.exports = router;
