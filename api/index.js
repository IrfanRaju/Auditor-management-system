// Vercel serverless entry: all /api/* requests are rewritten here (see vercel.json).
const { createApp } = require('../server/src/app');
module.exports = createApp();
