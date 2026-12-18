const router = require('express').Router();
const mongoose = require('mongoose');
const Report = require('../models/Report');
const Assignment = require('../models/Assignment');
const User = require('../models/User');
const { auth, requireAdmin } = require('../middleware/auth');
const { isDate, isId, wrap } = require('../utils');

// ---- date helpers (all dates are YYYY-MM-DD strings, calculated in UTC to avoid drift)
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const fmt = (d) => d.toISOString().slice(0, 10);
const addDays = (d, n) => new Date(d.getTime() + n * 86400000);
const weekStart = (d) => addDays(d, -((d.getUTCDay() + 6) % 7)); // Monday
const monthKey = (d) => fmt(d).slice(0, 7);

function reportFilter(req) {
  const filter = {};
  if (req.user.role === 'auditor') filter.auditor = req.user._id;
  else if (isId(req.query.auditor || '')) filter.auditor = new mongoose.Types.ObjectId(req.query.auditor);
  if (isDate(req.query.date)) filter.date = req.query.date;
  else if (isDate(req.query.from) || isDate(req.query.to)) {
    filter.date = {};
    if (isDate(req.query.from)) filter.date.$gte = req.query.from;
    if (isDate(req.query.to)) filter.date.$lte = req.query.to;
  }
  const brand = String(req.query.brand || '').trim();
  if (brand) filter.brand = { $regex: brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  return filter;
}

router.get('/total', auth, wrap(async (req, res) => {
  const [result] = await Report.aggregate([
    { $match: reportFilter(req) },
    { $group: { _id: null, total: { $sum: '$productsScanned' } } },
  ]);
  res.json({ total: result?.total || 0 });
}));

// List reports. Admin: all. Auditor: only own (read-only).
router.get('/', auth, wrap(async (req, res) => {
  const rows = await Report.find(reportFilter(req)).sort({ date: -1 }).limit(400).populate('auditor', 'name username');
  res.json(rows);
}));

// Progress summary: daily (14 days), weekly (8 weeks), monthly (6 months) + totals.
router.get('/summary', auth, wrap(async (req, res) => {
  const todayStr = isDate(req.query.today) ? req.query.today : fmt(new Date());
  const today = parse(todayStr);
  const filter = {};
  if (req.user.role === 'auditor') filter.auditor = req.user._id;
  else if (isId(req.query.auditor || '')) filter.auditor = new mongoose.Types.ObjectId(req.query.auditor);

  const dayStart = addDays(today, -13);
  const weekStartFirst = addDays(weekStart(today), -7 * 7);
  const monthFirst = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 5, 1));
  const earliest = [dayStart, weekStartFirst, monthFirst].sort((a, b) => a - b)[0];

  const reports = await Report.find({ ...filter, date: { $gte: fmt(earliest), $lte: todayStr } }).lean();
  const [allTime] = await Report.aggregate([{ $match: filter }, { $group: { _id: null, t: { $sum: '$productsScanned' }, days: { $sum: 1 } } }]);

  const daily = new Map(), weekly = new Map(), monthly = new Map();
  for (let i = 0; i < 14; i++) daily.set(fmt(addDays(dayStart, i)), 0);
  for (let i = 0; i < 8; i++) weekly.set(fmt(addDays(weekStartFirst, i * 7)), 0);
  for (let i = 0; i < 6; i++) monthly.set(monthKey(new Date(Date.UTC(monthFirst.getUTCFullYear(), monthFirst.getUTCMonth() + i, 1))), 0);

  const thisWeek = fmt(weekStart(today)), thisMonth = monthKey(today);
  const totals = { today: 0, week: 0, month: 0, allTime: allTime?.t || 0, reportDays: allTime?.days || 0 };
  const byAuditor = new Map();

  for (const r of reports) {
    const d = parse(r.date), n = r.productsScanned;
    if (daily.has(r.date)) daily.set(r.date, daily.get(r.date) + n);
    const wk = fmt(weekStart(d));
    if (weekly.has(wk)) weekly.set(wk, weekly.get(wk) + n);
    const mk = monthKey(d);
    if (monthly.has(mk)) monthly.set(mk, monthly.get(mk) + n);
    if (r.date === todayStr) totals.today += n;
    if (wk === thisWeek) totals.week += n;
    if (mk === thisMonth) {
      totals.month += n;
      byAuditor.set(String(r.auditor), (byAuditor.get(String(r.auditor)) || 0) + n);
    }
  }

  const aStats = await Assignment.aggregate([{ $match: filter }, { $group: { _id: '$status', c: { $sum: 1 } } }]);
  const assignments = { scheduled: 0, completed: 0, cancelled: 0 };
  aStats.forEach((s) => (assignments[s._id] = s.c));
  assignments.total = assignments.scheduled + assignments.completed + assignments.cancelled;

  const toArr = (m, key) => [...m].map(([k, v]) => ({ [key]: k, total: v }));
  const body = {
    today: todayStr,
    totals,
    assignments,
    daily: toArr(daily, 'date'),
    weekly: toArr(weekly, 'weekStart'),
    monthly: toArr(monthly, 'month'),
  };

  if (req.user.role === 'admin') {
    const users = await User.find({ role: 'auditor' }).select('name active');
    body.byAuditor = users
      .map((u) => ({ id: u._id, name: u.name, active: u.active, month: byAuditor.get(String(u._id)) || 0 }))
      .sort((a, b) => b.month - a.month);
  }
  res.json(body);
}));

// Admin enters/updates one daily report per auditor and brand.
router.post('/', auth, requireAdmin, wrap(async (req, res) => {
  const { auditor, date, productsScanned, brand, location, notes } = req.body;
  if (!isId(String(auditor || ''))) return res.status(400).json({ message: 'Select an auditor' });
  if (!isDate(date)) return res.status(400).json({ message: 'Valid date is required' });
  const n = Number(productsScanned);
  if (!Number.isInteger(n) || n < 0) return res.status(400).json({ message: 'Products scanned must be a whole number (0 or more)' });
  if (!(await User.exists({ _id: auditor, role: 'auditor' }))) return res.status(400).json({ message: 'Auditor not found' });
  const brandName = String(brand || '').trim();
  const report = await Report.findOneAndUpdate(
    { auditor, date, brand: brandName },
    { productsScanned: n, brand: brandName, location: location || '', notes: notes || '', enteredBy: req.user._id },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).populate('auditor', 'name username');
  res.status(201).json(report);
}));

router.delete('/:id', auth, requireAdmin, wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(400).json({ message: 'Bad id' });
  await Report.findByIdAndDelete(req.params.id);
  res.json({ message: 'Report deleted' });
}));

module.exports = router;
