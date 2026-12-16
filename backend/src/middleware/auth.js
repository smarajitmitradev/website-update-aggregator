const jwt = require('jsonwebtoken');

function requireAuth(req, res, next) {
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ message: 'Authentication required' });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.adminId = payload.sub;
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired session' });
  }
}

module.exports = requireAuth;
