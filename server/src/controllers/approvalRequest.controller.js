const approvalRequestService = require('../services/approvalRequest.service');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/AppError');

// Helper to check if user is super admin
const isSuperAdmin = (user) => {
  if (!user || !user.roles) return false;
  return user.roles.some((role) => {
    if (typeof role === 'string') return role === 'Super Administrator' || role === 'super_admin';
    return role.key === 'super_admin' || role.name === 'Super Administrator';
  });
};

const approvalRequestController = {
  list: catchAsync(async (req, res) => {
    const filter = { ...req.query };
    
    if (!isSuperAdmin(req.user)) {
      filter.requestedBy = req.user.id;
    }

    const requests = await approvalRequestService.list(filter);
    res.status(200).json({
      success: true,
      data: requests,
    });
  }),

  getById: catchAsync(async (req, res) => {
    const request = await approvalRequestService.getById(req.params.publicId);
    
    if (!isSuperAdmin(req.user)) {
      if (request.requestedBy._id.toString() !== req.user.id.toString()) {
        throw new AppError('Forbidden', 403);
      }
    }

    res.status(200).json({
      success: true,
      data: request,
    });
  }),

  approve: catchAsync(async (req, res) => {
    // We assume authorize('approval-requests:manage') protects this route
    const request = await approvalRequestService.approve(req.params.publicId, req.user);
    res.status(200).json({
      success: true,
      message: 'Request approved successfully',
      data: request,
    });
  }),

  reject: catchAsync(async (req, res) => {
    // We assume authorize('approval-requests:manage') protects this route
    const { reason } = req.body;
    const request = await approvalRequestService.reject(req.params.publicId, req.user, reason);
    res.status(200).json({
      success: true,
      message: 'Request rejected successfully',
      data: request,
    });
  }),

  cancel: catchAsync(async (req, res) => {
    // Protected by authenticate. Only requester can cancel (enforced in service).
    const request = await approvalRequestService.cancel(req.params.publicId, req.user);
    res.status(200).json({
      success: true,
      message: 'Request cancelled successfully',
      data: request,
    });
  }),
};

module.exports = approvalRequestController;
