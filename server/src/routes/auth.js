const router = require('express').Router();
const User = require('../models/User');
const { auth, requireAdmin, sign } = require('../middleware/auth');
const { wrap } = require('../utils');

const publicUser = (u) => ({ id: u._id, name: u.name, username: u.username, phone: u.phone, role: u.role, createdAt: u.createdAt });

router.post('/login', wrap(async (req, res) => {
  const username = String(req.body.username || '').toLowerCase().trim();
  const password = String(req.body.password || '');
  const user = await User.findOne({ username }).select('+password');
  if (!user || !user.active || !(await user.checkPassword(password))) {
    return res.status(401).json({ message: 'Invalid username or password' });
  }
  res.json({ token: sign(user), user: publicUser(user) });
}));

router.get('/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));

// Admin changes own username and/or password (current password required).
router.put('/credentials', auth, requireAdmin, wrap(async (req, res) => {
  const { currentPassword, newUsername, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');
  if (!currentPassword || !(await user.checkPassword(String(currentPassword)))) {
    return res.status(400).json({ message: 'Current password is incorrect' });
  }
  const username = newUsername ? String(newUsername).toLowerCase().trim() : user.username;
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
    return res.status(400).json({ message: 'Username must be 3-30 characters (letters, numbers, . _ -)' });
  }
  if (username !== user.username && (await User.exists({ username }))) {
    return res.status(409).json({ message: 'That username is already taken' });
  }
  if (newPassword) {
    if (String(newPassword).length < 6) return res.status(400).json({ message: 'New password must be at least 6 characters' });
    await user.setPassword(String(newPassword));
  }
  if (!newPassword && username === user.username) return res.status(400).json({ message: 'Nothing to change' });
  user.username = username;
  await user.save();
  res.json({ message: 'Login details updated', token: sign(user), user: publicUser(user) });
}));

module.exports = router;
