const router = require('express').Router();
const User = require('../models/User');
const Assignment = require('../models/Assignment');
const Report = require('../models/Report');
const { isId, wrap } = require('../utils');

const out = (u) => ({ id: u._id, name: u.name, username: u.username, phone: u.phone, cnic: u.cnic, role: u.role, active: u.active, createdAt: u.createdAt });

function normalizeCnic(value) {
  const cnic = String(value || '').trim();
  if (!cnic) return '';
  if (!/^(?:\d{13}|\d{5}-\d{7}-\d)$/.test(cnic)) return null;
  const digits = cnic.replace(/-/g, '');
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

router.get('/', wrap(async (req, res) => {
  const filter = {};
  if (['admin', 'auditor'].includes(req.query.role)) filter.role = req.query.role;
  const users = await User.find(filter).sort({ name: 1 });
  res.json(users.map(out));
}));

router.post('/', wrap(async (req, res) => {
  const { name, username, phone, cnic, role, password } = req.body;
  const uname = String(username || '').toLowerCase().trim();
  if (!name || !uname || !password) return res.status(400).json({ message: 'Name, username and password are required' });
  if (!/^[a-z0-9._-]{3,30}$/.test(uname)) return res.status(400).json({ message: 'Username must be 3-30 characters (letters, numbers, . _ -)' });
  if (String(password).length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });
  const normalizedCnic = normalizeCnic(cnic);
  if (normalizedCnic === null) return res.status(400).json({ message: 'CNIC must be 13 digits (12345-1234567-1)' });
  if (await User.exists({ username: uname })) return res.status(409).json({ message: 'Username already exists' });
  const user = new User({ name: String(name).trim(), username: uname, phone: phone || '', cnic: normalizedCnic, role: role === 'admin' ? 'admin' : 'auditor' });
  await user.setPassword(String(password));
  await user.save();
  res.status(201).json(out(user));
}));

async function otherActiveAdmins(id) {
  return User.countDocuments({ role: 'admin', active: true, _id: { $ne: id } });
}

router.put('/:id', wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(400).json({ message: 'Bad id' });
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: 'Worker not found' });
  const { name, username, phone, cnic, role, active, password } = req.body;

  const newRole = role ? (role === 'admin' ? 'admin' : 'auditor') : user.role;
  const newActive = typeof active === 'boolean' ? active : user.active;
  const losesAdmin = user.role === 'admin' && user.active && (newRole !== 'admin' || !newActive);
  if (losesAdmin && (await otherActiveAdmins(user._id)) === 0) {
    return res.status(400).json({ message: 'At least one active admin is required' });
  }
  if (username) {
    const uname = String(username).toLowerCase().trim();
    if (uname !== user.username) {
      if (!/^[a-z0-9._-]{3,30}$/.test(uname)) return res.status(400).json({ message: 'Invalid username' });
      if (await User.exists({ username: uname })) return res.status(409).json({ message: 'Username already exists' });
      user.username = uname;
    }
  }
  if (name) user.name = String(name).trim();
  if (phone !== undefined) user.phone = phone;
  if (cnic !== undefined) {
    const normalizedCnic = normalizeCnic(cnic);
    if (normalizedCnic === null) return res.status(400).json({ message: 'CNIC must be 13 digits (12345-1234567-1)' });
    user.cnic = normalizedCnic;
  }
  user.role = newRole;
  user.active = newActive;
  if (password) {
    if (String(password).length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });
    await user.setPassword(String(password));
  }
  await user.save();
  res.json(out(user));
}));

router.delete('/:id', wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(400).json({ message: 'Bad id' });
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: 'Worker not found' });
  if (String(user._id) === String(req.user._id)) return res.status(400).json({ message: 'You cannot delete your own account' });
  if (user.role === 'admin' && user.active && (await otherActiveAdmins(user._id)) === 0) {
    return res.status(400).json({ message: 'At least one active admin is required' });
  }
  await Promise.all([Assignment.deleteMany({ auditor: user._id }), Report.deleteMany({ auditor: user._id }), user.deleteOne()]);
  res.json({ message: 'Worker and related records deleted' });
}));

module.exports = router;
