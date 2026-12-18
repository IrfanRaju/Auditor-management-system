const router = require('express').Router();
const Assignment = require('../models/Assignment');
const Report = require('../models/Report');
const wa = require('../services/whatsapp');
const { isId, wrap } = require('../utils');

router.get('/status', (req, res) => res.json(wa.status()));

// Build an editable message from an assignment or report.
router.post('/compose', wrap(async (req, res) => {
  const { type, id, action } = req.body;
  if (!isId(String(id || ''))) return res.status(400).json({ message: 'Select a record' });
  if (type === 'assignment') {
    const a = await Assignment.findById(id).populate('auditor', 'name phone');
    if (!a) return res.status(404).json({ message: 'Assignment not found' });
    return res.json({ text: wa.assignmentMessage(a, a.auditor.name, action || 'created'), phone: a.auditor.phone });
  }
  if (type === 'report') {
    const r = await Report.findById(id).populate('auditor', 'name phone');
    if (!r) return res.status(404).json({ message: 'Report not found' });
    return res.json({ text: wa.reportMessage(r, r.auditor.name), phone: r.auditor.phone });
  }
  res.status(400).json({ message: 'type must be assignment or report' });
}));

// Send a (possibly edited/custom) message individually to one or more numbers via the Cloud API.
router.post('/send', wrap(async (req, res) => {
  const text = String(req.body.text || '').trim();
  const numbers = (Array.isArray(req.body.to) ? req.body.to : [req.body.to]).filter(Boolean);
  if (!text) return res.status(400).json({ message: 'Message is empty' });
  if (!numbers.length) return res.status(400).json({ message: 'Add at least one recipient' });
  const results = await wa.sendToMany(numbers, text);
  res.json({ ok: results.some((r) => r.ok), results });
}));

module.exports = router;
