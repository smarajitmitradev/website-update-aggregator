const mongoose = require('mongoose');

const updateSchema = new mongoose.Schema({
  websiteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Website', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 500 },
  description: { type: String, default: '', maxlength: 5000 },
  content: { type: String, default: '', maxlength: 20000 },
  image: { type: String, default: '' },
  originalUrl: { type: String, required: true },
  normalizedUrl: { type: String, required: true },
  publishedAt: { type: Date, default: null, index: true },
  collectedAt: { type: Date, default: Date.now, index: true },
  category: { type: String, default: 'General', index: true },
  isFeatured: { type: Boolean, default: false, index: true },
}, { timestamps: true });

updateSchema.index({ websiteId: 1, normalizedUrl: 1 }, { unique: true });
updateSchema.index({ publishedAt: -1 });
updateSchema.index({ title: 'text', description: 'text' });
module.exports = mongoose.model('Update', updateSchema);
