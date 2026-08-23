const approvalRequestService = require('../services/approvalRequest.service');
const catchAsync = require('../utils/catchAsync');

const isSuperAdmin = (user) => {
  if (!user || !user.roles) return false;
  return user.roles.some((role) => {
    if (typeof role === 'string') return role === 'Super Administrator' || role === 'super_admin';
    return role.key === 'super_admin' || role.name === 'Super Administrator';
  });
};

const getModuleFromRequestType = (requestType) => {
  const lastUnderscore = requestType.lastIndexOf('_');
  if (lastUnderscore > 0) {
    const action = requestType.slice(lastUnderscore + 1);
    if (['CREATE', 'UPDATE', 'DELETE', 'CANCEL', 'COMPLETE', 'RELEASE', 'CONSUME', 'STATUS', 'RECONCILE'].includes(action)) {
      return requestType.slice(0, lastUnderscore).toLowerCase().replace(/_/g, '-');
    }
  }
  return requestType.split('_')[0].toLowerCase();
};

const requireGlobalApproval = (requestType) => catchAsync(async (req, res, next) => {
  if (isSuperAdmin(req.user)) {
    return next();
  }

  const approvalRequest = await approvalRequestService.createRequest({
    requestType,
    module: getModuleFromRequestType(requestType),
    requestedBy: req.user.id,
    payload: {
      body: req.body,
      params: req.params,
      query: req.query
    }
  });

  return res.status(202).json({
    success: true,
    isApprovalRequest: true,
    message: 'Request submitted for approval',
    data: approvalRequest
  });
});

module.exports = requireGlobalApproval;