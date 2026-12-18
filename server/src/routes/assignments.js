const router = require('express').Router();
const Assignment = require('../models/Assignment');
const User = require('../models/User');
const { auth, requireAdmin } = require('../middleware/auth');
const { notifyAssignment } = require('../services/whatsapp');
const { isDate, isTime, isId, wrap } = require('../utils');

const populate = (q) => q.populate('auditor', 'name phone username');

// Admin: all (filterable). Auditor: ONLY their own, read-only.
router.get('/', auth, wrap(async (req, res) => {
  const filter = {};
  if (req.user.role === 'auditor') filter.auditor = req.user._id;
  else if (isId(req.query.auditor || '')) filter.auditor = req.query.auditor;
  if (isDate(req.query.date)) filter.date = req.query.date;
  if (['scheduled', 'completed', 'cancelled'].includes(req.query.status)) filter.status = req.query.status;
  const rows = await populate(Assignment.find(filter).sort({ date: -1, time: -1 }).limit(300));
  res.json(rows);
}));

async function applyNotify(assignment, action) {
  const auditor = await User.findById(assignment.auditor);
  const result = await notifyAssignment(assignment, auditor, action);
  assignment.whatsapp = { sentAt: new Date(), ok: result.ok, detail: result.detail };
  await assignment.save();
  return { ok: result.ok, detail: result.detail };
}

function validate(b, partial = false) {
  if (!partial || b.auditor !== undefined) if (!isId(String(b.auditor || ''))) return 'Select an auditor';
  if (!partial || b.date !== undefined) if (!isDate(b.date)) return 'Valid date is required';
  if (b.time !== undefined && !isTime(b.time)) return 'Time must be HH:mm';
  if (!partial || b.location !== undefined) if (!String(b.location || '').trim()) return 'Location is required';
  if (!partial || b.brand !== undefined) if (!String(b.brand || '').trim()) return 'Brand is required';
  return null;
}

router.post('/', auth, requireAdmin, wrap(async (req, res) => {
  const err = validate(req.body);
  if (err) return res.status(400).json({ message: err });
  const auditor = await User.findOne({ _id: req.body.auditor, role: 'auditor', active: true });
  if (!auditor) return res.status(400).json({ message: 'Auditor not found or inactive' });
  const a = await Assignment.create({
    auditor: auditor._id,
    date: req.body.date,
    time: req.body.time || '',
    location: req.body.location.trim(),
    brand: req.body.brand.trim(),
    notes: req.body.notes || '',
  });
  const whatsapp = await applyNotify(a, 'created');
  res.status(201).json({ assignment: await populate(Assignment.findById(a._id)), whatsapp });
}));

router.put('/:id', auth, requireAdmin, wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(400).json({ message: 'Bad id' });
  const err = validate(req.body, true);
  if (err) return res.status(400).json({ message: err });
  const a = await Assignment.findById(req.params.id);
  if (!a) return res.status(404).json({ message: 'Assignment not found' });
  const prevStatus = a.status;
  for (const k of ['auditor', 'date', 'time', 'location', 'brand', 'notes']) if (req.body[k] !== undefined) a[k] = req.body[k];
  if (['scheduled', 'completed', 'cancelled'].includes(req.body.status)) a.status = req.body.status;
  await a.save();
  let whatsapp = null;
  if (a.status === 'cancelled' && prevStatus !== 'cancelled') whatsapp = await applyNotify(a, 'cancelled');
  else if (a.status !== 'completed') whatsapp = await applyNotify(a, 'updated');
  res.json({ assignment: await populate(Assignment.findById(a._id)), whatsapp });
}));

router.post('/:id/cancel', auth, requireAdmin, wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(400).json({ message: 'Bad id' });
  const a = await Assignment.findById(req.params.id);
  if (!a) return res.status(404).json({ message: 'Assignment not found' });
  a.status = 'cancelled';
  await a.save();
  const whatsapp = await applyNotify(a, 'cancelled');
  res.json({ assignment: await populate(Assignment.findById(a._id)), whatsapp });
}));

router.delete('/:id', auth, requireAdmin, wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(400).json({ message: 'Bad id' });
  const assignment = await Assignment.findByIdAndDelete(req.params.id);
  if (!assignment) return res.status(404).json({ message: 'Assignment not found' });
  res.json({ message: 'Assignment deleted' });
}));

module.exports = router;
