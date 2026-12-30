const router = require('express').Router();
const Assignment = require('../models/Assignment');
const User = require('../models/User');
const { auth, requireAdmin } = require('../middleware/auth');
const { wrap } = require('../utils');
const nlpRules = require('../services/nlpRules');

const NLP_URL = (process.env.NLP_SERVICE_URL || 'http://127.0.0.1:8001').replace(/\/$/, '');
const NLP_TIMEOUT_MS = Number(process.env.NLP_TIMEOUT_MS || 12000);

async function fetchNlp(url, options, signal) {
  const retryDelays = [250, 500, 1000, 1500, 2000];
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await fetch(url, { ...options, signal });
    } catch (error) {
      if (error.name === 'AbortError' || attempt >= retryDelays.length) throw error;
      await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]));
    }
  }
}

async function requestNlp(path, { method = 'GET', body } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NLP_TIMEOUT_MS);
  try {
    const response = await fetchNlp(`${NLP_URL}${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    }, controller.signal);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.detail || data.message || `NLP service returned HTTP ${response.status}`);
      error.status = 502;
      throw error;
    }
    return data;
  } catch (error) {
    if (error.status) throw error;
    if (error.name === 'AbortError') {
      const timeoutError = new Error('NLP service timed out');
      timeoutError.status = 504;
      throw timeoutError;
    }
    const unavailableError = new Error('NLP service unavailable. Start it with `npm run dev` or check NLP_SERVICE_URL.');
    unavailableError.status = 503;
    throw unavailableError;
  } finally {
    clearTimeout(timer);
  }
}

async function withNlpFallback(path, body, fallback) {
  if (process.env.VERCEL === '1') return fallback();
  try {
    return await requestNlp(path, { method: 'POST', body });
  } catch (error) {
    console.warn(`NLP request ${path} failed; using built-in rules: ${error.message}`);
    return fallback();
  }
}

router.use(auth, requireAdmin);

router.get('/health', wrap(async (req, res) => {
  if (process.env.VERCEL === '1') {
    return res.json({ ok: true, mode: 'built-in', detail: 'Built-in NLP is active for this deployment.' });
  }
  try {
    const detail = await requestNlp('/health');
    if (detail.ok) return res.json({ ok: true, mode: 'service', detail: '' });
  } catch (error) {
    console.warn(`NLP health check failed; using built-in rules: ${error.message}`);
  }
  res.json({ ok: true, mode: 'built-in', detail: 'Built-in NLP fallback is active.' });
}));

router.post('/assignment/parse', wrap(async (req, res) => {
  const text = String(req.body?.text || '').trim();
  if (text.length < 5 || text.length > 2000) {
    return res.status(400).json({ message: 'Enter an assignment sentence between 5 and 2000 characters.' });
  }

  const auditors = await User.find({ role: 'auditor', active: true }).select('name').lean();
  const payload = {
    text,
    auditors: auditors.map((auditor) => ({ id: String(auditor._id), name: auditor.name })),
  };
  const result = await withNlpFallback('/extract-assignment', payload, () => (
    nlpRules.extractAssignment(text, payload.auditors)
  ));
  res.json({ ...result, sourceText: text });
}));

router.post('/chat', wrap(async (req, res) => {
  const question = String(req.body?.question || '').trim();
  if (question.length < 2 || question.length > 1000) {
    return res.status(400).json({ message: 'Enter a question between 2 and 1000 characters.' });
  }

  const classified = await withNlpFallback(
    '/classify-question',
    { question },
    () => nlpRules.classifyQuestion(question),
  );

  const intent = classified.intent || 'help';
  if (intent === 'help') {
    return res.json({
      answer: 'I can answer questions about today\'s and tomorrow\'s assignments, pending or completed assignments, and an auditor\'s assignment history. Try: "Show pending assignments" or "Show Irfan assignment history".',
      results: [],
      count: 0,
    });
  }

  const today = new Date();
  const dateString = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const filter = {};
  if (intent === 'today_assignments' || intent === 'today_auditors') {
    filter.date = dateString(today);
    filter.status = { $ne: 'cancelled' };
  }
  if (intent === 'tomorrow_assignments') filter.date = dateString(tomorrow);
  if (intent === 'pending_assignments') filter.status = 'scheduled';
  if (intent === 'completed_assignments') filter.status = 'completed';

  if (intent === 'auditor_history' && !classified.auditorName) {
    return res.json({
      answer: 'Please include the auditor name, for example: Show Irfan assignment history.',
      results: [],
      count: 0,
    });
  }

  if (classified.auditorName) {
    const escapedName = String(classified.auditorName).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const auditor = await User.findOne({
      role: 'auditor',
      name: { $regex: `^${escapedName}`, $options: 'i' },
    }).select('_id name').lean();
    if (!auditor) {
      return res.json({
        answer: `I couldn't find an auditor named "${classified.auditorName}" in the database. Check the name and try again.`,
        results: [],
        count: 0,
      });
    }
    filter.auditor = auditor._id;
  }

  const rows = await Assignment.find(filter)
    .sort({ date: -1, time: 1 })
    .limit(100)
    .populate('auditor', 'name')
    .lean();
  const count = intent === 'today_auditors'
    ? (await Assignment.distinct('auditor', filter)).length
    : await Assignment.countDocuments(filter);
  const label = {
    today_assignments: 'assignments scheduled for today',
    today_auditors: 'auditors with assignments today',
    tomorrow_assignments: 'assignments scheduled for tomorrow',
    pending_assignments: 'pending assignments',
    completed_assignments: 'completed assignments',
    auditor_history: 'assignments in the selected auditor\'s history',
    all_assignments: 'assignments',
  }[intent] || 'assignments';

  res.json({
    answer: count === 0
      ? `There are no ${label} in the database.`
      : `I found ${count} ${label}. Here ${count === 1 ? 'is the record' : 'are the records'} from the database.`,
    count,
    results: rows.map((assignment) => ({
      id: String(assignment._id),
      auditor: assignment.auditor?.name || 'Unknown auditor',
      date: assignment.date,
      time: assignment.time,
      brand: assignment.brand,
      location: assignment.location,
      status: assignment.status,
    })),
  });
}));

module.exports = router;
