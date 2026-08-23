const Joi = require('joi');

const query = Joi.object({
  status: Joi.string().valid('PENDING', 'APPROVED', 'REJECTED', 'EXECUTED', 'FAILED', 'CANCELLED').optional(),
  module: Joi.string().optional(),
});

const reject = Joi.object({
  reason: Joi.string().min(3).max(500).required(),
});

module.exports = { query, reject };
