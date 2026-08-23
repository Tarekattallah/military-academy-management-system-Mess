const ApprovalRequest = require('../models/approvalRequest.model');

const approvalRequestRepository = {
  create(data) {
    return ApprovalRequest.create(data);
  },

  findById(id) {
    return ApprovalRequest.findOne({ publicId: id }).populate('requestedBy reviewedBy');
  },

  findAll(filter = {}) {
    return ApprovalRequest.find(filter)
      .sort({ createdAt: -1 })
      .populate('requestedBy reviewedBy');
  },

  updateById(id, data) {
    return ApprovalRequest.findOneAndUpdate({ publicId: id }, data, { new: true, runValidators: true });
  },

  findOneAndUpdate(filter, update, options = {}) {
    return ApprovalRequest.findOneAndUpdate(filter, update, { new: true, runValidators: true, ...options });
  },
};

module.exports = approvalRequestRepository;
