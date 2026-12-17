/**
 * restrictTo — role-based access control (RBAC).
 * Enforces that the authenticated user possesses one of the allowed roles.
 * Must be mounted after the 'protect' authentication middleware.
 */
export const restrictTo = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Access denied: insufficient permissions' })
  }
  next()
}

export default restrictTo
