const express = require('express');
const mealDistributionController = require('../controllers/mealDistribution.controller');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const mealDistributionValidation = require('../validations/mealDistribution.validation');
const requireGlobalApproval = require('../middlewares/requireGlobalApproval');

const router = express.Router();

router.use(authenticate);

router.post('/', authorize('meal-distributions:create'), validate(mealDistributionValidation.create, 'body'), requireGlobalApproval('MEAL_DISTRIBUTION_CREATE'), mealDistributionController.create);
router.get('/', authorize('meal-distributions:view'), validate(mealDistributionValidation.query, 'query'), mealDistributionController.list);
router.get('/:id', authorize('meal-distributions:view'), mealDistributionController.getById);
router.post('/:id/complete', authorize('meal-distributions:complete'), validate(mealDistributionValidation.complete, 'body'), requireGlobalApproval('MEAL_DISTRIBUTION_COMPLETE'), mealDistributionController.complete);
router.post('/:id/cancel', authorize('meal-distributions:cancel'), validate(mealDistributionValidation.cancel, 'body'), requireGlobalApproval('MEAL_DISTRIBUTION_CANCEL'), mealDistributionController.cancel);
router.patch('/:id/status', authorize('meal-distributions:update'), validate(mealDistributionValidation.statusUpdate, 'body'), requireGlobalApproval('MEAL_DISTRIBUTION_STATUS'), mealDistributionController.updateStatus);

module.exports = router;
