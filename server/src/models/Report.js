const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    auditor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD
    productsScanned: { type: Number, required: true, min: 0 },
    brand: { type: String, default: '', trim: true },
    location: { type: String, default: '', trim: true },
    notes: { type: String, default: '' },
    enteredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
schema.index({ auditor: 1, date: 1, brand: 1 }, { unique: true });

module.exports = mongoose.models.Report || mongoose.model('Report', schema);
