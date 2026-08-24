const approvalRequestRepository = require('../repositories/approvalRequest.repository');
const approvalRegistry = require('../utils/approvalRegistry');
const AppError = require('../utils/AppError');

function safeBroadcast(event, data = {}) {
  try {
    const websocket = require('../utils/websocket');
    websocket.broadcast(event, data);
  } catch (e) {
    console.warn('[websocket] Safe broadcast failed:', e.message);
  }
}

const approvalRequestService = {
  async list(filter = {}) {
    return approvalRequestRepository.findAll(filter);
  },

  async getById(id) {
    const req = await approvalRequestRepository.findById(id);
    if (!req) throw new AppError('Approval request not found', 404);
    return req;
  },

  async createRequest({ requestType, module, requestedBy, payload }) {
    // Explicit static allowlist check
    if (!approvalRegistry[requestType]) {
      throw new AppError('Unknown request type for approval', 400);
    }

    const created = await approvalRequestRepository.create({
      requestType,
      module,
      requestedBy,
      payload,
      status: 'PENDING',
    });

    safeBroadcast('notifications_update', { type: 'approval', action: 'create' });
    return created;
  },

  async approve(publicId, user) {
    const req = await approvalRequestRepository.findOneAndUpdate(
      { publicId, status: 'PENDING' },
      { status: 'APPROVED' }
    );
    
    if (!req) {
      throw new AppError('Request not found, not pending, or currently being processed', 400);
    }

    req.reviewedBy = user.id;
    req.reviewedAt = new Date();

    const handler = approvalRegistry[req.requestType];
    if (!handler) {
      req.status = 'FAILED';
      req.executionResult = 'Handler not found in registry';
      await req.save({ validateModifiedOnly: true });
      safeBroadcast('notifications_update', { type: 'approval', action: 'failed' });
      throw new AppError('Handler not found', 500);
    }

    try {
      // Execute the original business service.
      // We pass the requester as the acting user so that the business logic
      // and audit logs correctly attribute the action to the original requester.
      const result = await handler(req.payload, { user: req.requestedBy });
      
      req.status = 'EXECUTED';
      req.executionResult = result;
    } catch (error) {
      req.status = 'FAILED';
      // If it's an AppError, we throw it so the controller returns the correct status code (e.g. 403 or 400)
      req.executionResult = error.message || 'Execution failed';
      await req.save({ validateModifiedOnly: true });
      safeBroadcast('notifications_update', { type: 'approval', action: 'failed' });
      throw error;
    }

    await req.save({ validateModifiedOnly: true });
    safeBroadcast('notifications_update', { type: 'approval', action: 'approve' });
    return req;
  },

  async reject(id, user, reason) {
    const req = await this.getById(id);
    
    if (req.status !== 'PENDING') {
      throw new AppError('Request is not pending', 400);
    }
    if (!reason) {
      throw new AppError('Rejection reason is required', 400);
    }

    req.status = 'REJECTED';
    req.reviewedBy = user.id;
    req.reviewedAt = new Date();
    req.rejectionReason = reason;

    await req.save({ validateModifiedOnly: true });
    safeBroadcast('notifications_update', { type: 'approval', action: 'reject' });
    return req;
  },

  async cancel(id, user) {
    const req = await this.getById(id);
    
    // Only the original requester can cancel
    if (req.requestedBy._id.toString() !== user.id.toString()) {
      throw new AppError('You can only cancel your own requests', 403);
    }
    
    if (req.status !== 'PENDING') {
      throw new AppError('Only pending requests can be cancelled', 400);
    }

    req.status = 'CANCELLED';
    await req.save({ validateModifiedOnly: true });
    safeBroadcast('notifications_update', { type: 'approval', action: 'cancel' });
    return req;
  },
};

module.exports = approvalRequestService;
