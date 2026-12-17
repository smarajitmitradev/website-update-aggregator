const mongoose = require('mongoose');

const websiteSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, unique: true, lowercase: true, index: true },
  url: { type: String, required: true, trim: true },
  rssFeedUrl: { type: String, default: '', trim: true },
  apiUrl: { type: String, default: '', trim: true },
  apiTokenEncrypted: { type: String, default: '', select: false },
  logo: { type: String, default: '', trim: true },
  description: { type: String, default: '', maxlength: 1000 },
  category: { type: String, default: 'General', trim: true, maxlength: 60 },
  isActive: { type: Boolean, default: true, index: true },
  lastFetchedAt: { type: Date, default: null },
  nextFetchAt: { type: Date, default: null },
  fetchStatus: { type: String, enum: ['idle', 'fetching', 'success', 'error'], default: 'idle' },
  fetchError: { type: String, default: '' },
  fetchFailures: { type: Number, default: 0, min: 0 },
  fetchLockUntil: { type: Date, default: null, select: false },
}, { timestamps: true });

websiteSchema.index({ isActive: 1, nextFetchAt: 1 });
module.exports = mongoose.model('Website', websiteSchema);
