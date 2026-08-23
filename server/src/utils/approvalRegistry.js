/**
 * Explicit Service Registry for Global Approval Workflow
 * 
 * Maps known, authorized requestTypes to their actual service implementations.
 * No dynamic resolution is allowed. Only entries explicitly listed here
 * can be executed by the Approval Executor.
 */

const receivingService = require('../services/receiving.service');
const wasteService = require('../services/waste.service');
const transferService = require('../services/transfer.service');
const returnService = require('../services/return.service');
const batchService = require('../services/batch.service');
const inventoryTransactionService = require('../services/inventoryTransaction.service');
const productService = require('../services/product.service');
const categoryService = require('../services/category.service');
const unitService = require('../services/unit.service');
const supplierService = require('../services/supplier.service');
const warehouseService = require('../services/warehouse.service');
const mealDistributionService = require('../services/mealDistribution.service');
const reservationService = require('../services/reservation.service');
const menuService = require('../services/menu.service');
const recipeService = require('../services/recipe.service');
const dailyClosingService = require('../services/dailyClosing.service');

const approvalRegistry = {
  // Receiving
  'RECEIVING_CREATE': async (payload, reqInfo) => {
    const createdBy = reqInfo.user.id || reqInfo.user._id || reqInfo.user;
    const data = { ...payload.body, createdBy };
    return receivingService.create(data);
  },
  'RECEIVING_CANCEL': async (payload, reqInfo) => {
    const performedBy = reqInfo.user.id || reqInfo.user._id || reqInfo.user;
    const { id } = payload.params;
    const { reason } = payload.body || {};
    return receivingService.cancel(id, performedBy, reason);
  },

  // Waste
  'WASTE_CREATE': async (payload, reqInfo) => {
    const createdBy = reqInfo.user.id || reqInfo.user._id || reqInfo.user;
    const data = { ...payload.body, createdBy };
    return wasteService.create(data);
  },
  'WASTE_CANCEL': async (payload, reqInfo) => {
    const performedBy = reqInfo.user.id || reqInfo.user._id || reqInfo.user;
    const { id } = payload.params;
    const { reason } = payload.body || {};
    return wasteService.cancel(id, performedBy, reason);
  },

  // Transfer
  'TRANSFER_CREATE': async (payload, reqInfo) => {
    const createdBy = reqInfo.user.id || reqInfo.user._id || reqInfo.user;
    const data = { ...payload.body, createdBy };
    return transferService.create(data);
  },
  'TRANSFER_CANCEL': async (payload, reqInfo) => {
    const performedBy = reqInfo.user.id || reqInfo.user._id || reqInfo.user;
    const { id } = payload.params;
    const { reason } = payload.body || {};
    return transferService.cancel(id, performedBy, reason);
  },

  // Returns
  'RETURN_CREATE': async (payload, reqInfo) => {
    const createdBy = reqInfo.user.id || reqInfo.user._id || reqInfo.user;
    const data = { ...payload.body, createdBy };
    return returnService.create(data);
  },
  'RETURN_CANCEL': async (payload, reqInfo) => {
    const performedBy = reqInfo.user.id || reqInfo.user._id || reqInfo.user;
    const { id } = payload.params;
    const { reason } = payload.body || {};
    return returnService.cancel(id, performedBy, reason);
  },

  // Batches
  'BATCH_CREATE': async (payload) => {
    return batchService.create(payload.body);
  },
  'BATCH_UPDATE': async (payload) => {
    return batchService.update(payload.params.id, payload.body);
  },
  'BATCH_DELETE': async (payload) => {
    return batchService.remove(payload.params.id);
  },

  // Inventory Transactions
  'INVENTORY_TRANSACTION_CREATE': async (payload, reqInfo) => {
    const performedBy = reqInfo.user.id || reqInfo.user._id || reqInfo.user;
    const data = { ...payload.body, performedBy };
    return inventoryTransactionService.create(data);
  },

  // Master Data: Products
  'PRODUCT_CREATE': async (payload) => {
    return productService.create(payload.body);
  },
  'PRODUCT_UPDATE': async (payload) => {
    return productService.update(payload.params.id, payload.body);
  },
  'PRODUCT_DELETE': async (payload) => {
    return productService.remove(payload.params.id);
  },

  // Master Data: Categories
  'CATEGORY_CREATE': async (payload) => {
    return categoryService.create(payload.body);
  },
  'CATEGORY_UPDATE': async (payload) => {
    return categoryService.update(payload.params.id, payload.body);
  },
  'CATEGORY_DELETE': async (payload) => {
    return categoryService.remove(payload.params.id);
  },

  // Master Data: Units
  'UNIT_CREATE': async (payload) => {
    return unitService.create(payload.body);
  },
  'UNIT_UPDATE': async (payload) => {
    return unitService.update(payload.params.id, payload.body);
  },
  'UNIT_DELETE': async (payload) => {
    return unitService.remove(payload.params.id);
  },

  // Master Data: Suppliers
  'SUPPLIER_CREATE': async (payload) => {
    return supplierService.create(payload.body);
  },
  'SUPPLIER_UPDATE': async (payload) => {
    return supplierService.update(payload.params.id, payload.body);
  },
  'SUPPLIER_DELETE': async (payload) => {
    return supplierService.remove(payload.params.id);
  },

  // Master Data: Warehouses
  'WAREHOUSE_CREATE': async (payload) => {
    return warehouseService.create(payload.body);
  },
  'WAREHOUSE_UPDATE': async (payload) => {
    return warehouseService.update(payload.params.id, payload.body);
  },
  'WAREHOUSE_DELETE': async (payload) => {
    return warehouseService.remove(payload.params.id);
  },

  // Meal Distributions
  'MEAL_DISTRIBUTION_CREATE': async (payload, reqInfo) => {
    const distributedBy = reqInfo.user.id || reqInfo.user._id || reqInfo.user;
    const data = { ...payload.body, distributedBy };
    return mealDistributionService.create(data);
  },
  'MEAL_DISTRIBUTION_COMPLETE': async (payload, reqInfo) => {
    const completedBy = reqInfo.user.id || reqInfo.user._id || reqInfo.user;
    return mealDistributionService.complete(payload.params.id, payload.body, completedBy);
  },
  'MEAL_DISTRIBUTION_CANCEL': async (payload, reqInfo) => {
    const cancelledBy = reqInfo.user.id || reqInfo.user._id || reqInfo.user;
    return mealDistributionService.cancel(payload.params.id, payload.body?.reason, cancelledBy);
  },
  'MEAL_DISTRIBUTION_STATUS': async (payload) => {
    return mealDistributionService.updateStatus(payload.params.id, payload.body?.status);
  },

  // Reservations
  'RESERVATION_CREATE': async (payload, reqInfo) => {
    const reservedBy = reqInfo.user.id || reqInfo.user._id || reqInfo.user;
    const data = { ...payload.body, reservedBy };
    return reservationService.create(data);
  },
  'RESERVATION_RELEASE': async (payload, reqInfo) => {
    const releasedBy = reqInfo.user.id || reqInfo.user._id || reqInfo.user;
    return reservationService.release(payload.params.id, releasedBy, payload.body?.notes);
  },
  'RESERVATION_CONSUME': async (payload) => {
    return reservationService.consume(payload.params.id, payload.body?.notes);
  },
  'RESERVATION_STATUS': async (payload) => {
    return reservationService.updateStatus(payload.params.id, payload.body?.status);
  },

  // Menus
  'MENU_CREATE': async (payload, reqInfo) => {
    const createdBy = reqInfo.user.id || reqInfo.user._id || reqInfo.user;
    const data = { ...payload.body, createdBy };
    return menuService.create(data);
  },
  'MENU_UPDATE': async (payload) => {
    return menuService.update(payload.params.id, payload.body);
  },
  'MENU_STATUS': async (payload) => {
    return menuService.updateStatus(payload.params.id, payload.body?.status);
  },

  // Recipes
  'RECIPE_CREATE': async (payload, reqInfo) => {
    const createdBy = reqInfo.user.id || reqInfo.user._id || reqInfo.user;
    const data = { ...payload.body, createdBy };
    return recipeService.create(data);
  },
  'RECIPE_UPDATE': async (payload) => {
    return recipeService.update(payload.params.id, payload.body);
  },
  'RECIPE_STATUS': async (payload) => {
    return recipeService.updateStatus(payload.params.id, payload.body?.status);
  },

  // Daily Closing
  'DAILY_CLOSING_RECONCILE': async (payload, reqInfo) => {
    const userId = reqInfo.user.id || reqInfo.user._id || reqInfo.user;
    return dailyClosingService.startReconciliation(payload.params.id, userId);
  },
};

module.exports = approvalRegistry;
