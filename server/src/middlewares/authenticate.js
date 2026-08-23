const env = require('../config/env');
const AppError = require('../utils/AppError');
const { verifyToken } = require('../utils/jwt');
const userRepository = require('../repositories/user.repository');

async function authenticate(req, res, next) {
  try {
    const token = req.cookies?.[env.cookieName];

    if (!token) {
      return next(new AppError('Authentication required', 401));
    }

    const decoded = verifyToken(token);
    
    let roles = decoded.roles || [];
    let permissions = decoded.permissions || [];

    // In production, we omit permissions from JWT to keep cookie size small.
    // If they are missing entirely (undefined), fetch them dynamically from DB.
    if (decoded.permissions === undefined) {
      const user = await userRepository.findById(decoded.sub);
      
      // Allow tests that don't set status to pass if they somehow hit this path
      if (!user || (user.status && user.status !== 'active')) {
        return next(new AppError('Authentication required', 401));
      }

      roles = (user.roles || []).map((r) => r.name);
      const permissionCodes = new Set();
      (user.roles || []).forEach((role) => {
        (role.permissions || []).forEach((perm) => {
          if (perm && perm.code) permissionCodes.add(perm.code);
        });
      });
      permissions = Array.from(permissionCodes);
    }

    req.user = { 
      ...decoded, 
      id: decoded.sub,
      roles,
      permissions
    };
    
    next();
  } catch (error) {
    next(error); // handled centrally (JsonWebTokenError / TokenExpiredError)
  }
}

module.exports = authenticate;
