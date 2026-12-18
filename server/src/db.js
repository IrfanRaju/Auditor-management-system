const mongoose = require('mongoose');
const { ensureDefaultAdmin } = require('./seed');
const Report = require('./models/Report');

let cached = global.__mongoCache || (global.__mongoCache = { conn: null, promise: null });

async function updateReportIndexes() {
  await Report.init();
  const indexes = await Report.collection.indexes();
  const legacyIndex = indexes.find((index) => {
    const keys = Object.keys(index.key || {});
    return index.unique && keys.length === 2 && index.key.auditor === 1 && index.key.date === 1;
  });
  if (legacyIndex) {
    await Report.collection.dropIndex(legacyIndex.name);
    console.log('Updated report uniqueness to auditor, date, and brand.');
  }
  await Report.createIndexes();
}

async function connectDB() {
  if (cached.conn) return cached.conn;
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set');
  if (!cached.promise) {
    mongoose.set('strictQuery', true);
    cached.promise = mongoose
      .connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 })
      .then(async (m) => {
        await updateReportIndexes();
        await ensureDefaultAdmin();
        return m;
      })
      .catch((e) => {
        cached.promise = null;
        throw e;
      });
  }
  cached.conn = await cached.promise;
  return cached.conn;
}

module.exports = { connectDB };
