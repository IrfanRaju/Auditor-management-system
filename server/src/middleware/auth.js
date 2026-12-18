const jwt = require('jsonwebtoken');
const User = require('../models/User');

function secret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET is required in production');
  return 'dev-only-secret-change-me';
}

const sign = (user) => jwt.sign({ id: user._id.toString(), role: user.role }, secret(), { expiresIn: '7d' });

async function auth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: 'Login required' });
    const payload = jwt.verify(token, secret());
    const user = await User.findById(payload.id);
    if (!user || !user.active) return res.status(401).json({ message: 'Account not available' });
    req.user = user;
    next();
  } catch (e) {
    res.status(401).json({ message: 'Session expired, please login again' });
  }
}

const requireAdmin = (req, res, next) =>
  req.user && req.user.role === 'admin' ? next() : res.status(403).json({ message: 'Admin access only' });

module.exports = { auth, requireAdmin, sign };
