const express = require('express');
const categoryController = require('../controllers/category.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const categoryValidation = require('../validations/category.validation');
const requireGlobalApproval = require('../middlewares/requireGlobalApproval');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('categories:view'), categoryController.list);
router.get('/:id', authorize('categories:view'), categoryController.getById);
router.post('/', authorize('categories:create'), validate(categoryValidation.create), requireGlobalApproval('CATEGORY_CREATE'), categoryController.create);
router.patch('/:id', authorize('categories:update'), validate(categoryValidation.update), requireGlobalApproval('CATEGORY_UPDATE'), categoryController.update);
router.delete('/:id', authorize('categories:delete'), requireGlobalApproval('CATEGORY_DELETE'), categoryController.remove);

module.exports = router;
