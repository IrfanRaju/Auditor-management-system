const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    auditor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD
    time: { type: String, default: '' }, // HH:mm
    location: { type: String, required: true, trim: true },
    brand: { type: String, required: true, trim: true },
    notes: { type: String, default: '' },
    status: { type: String, enum: ['scheduled', 'completed', 'cancelled'], default: 'scheduled' },
    whatsapp: {
      sentAt: Date,
      ok: Boolean,
      detail: String,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Assignment || mongoose.model('Assignment', schema);
