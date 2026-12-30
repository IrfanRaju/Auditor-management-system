require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const express = require('express');
const cors = require('cors');
const { connectDB } = require('./db');
const { auth, requireAdmin } = require('./middleware/auth');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',') : true }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true }));

  // Connect to MongoDB lazily (works for long-running server and for serverless).
  app.use('/api', async (req, res, next) => {
    try { await connectDB(); next(); } catch (e) { console.error(e.message); res.status(503).json({ message: 'Database unavailable: ' + e.message }); }
  });

  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/workers', auth, requireAdmin, require('./routes/workers'));
  app.use('/api/assignments', require('./routes/assignments'));
  app.use('/api/reports', require('./routes/reports'));
  app.use('/api/nlp', require('./routes/nlp'));
  app.use('/api/whatsapp', auth, requireAdmin, require('./routes/whatsapp'));

  app.use('/api', (req, res) => res.status(404).json({ message: 'Not found' }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err);
    if (err.code === 11000) return res.status(409).json({ message: 'Duplicate entry' });
    res.status(500).json({ message: 'Server error' });
  });
  return app;
}

module.exports = { createApp };
