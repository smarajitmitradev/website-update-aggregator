const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
  fetchInterval: { type: Number, default: 15, min: 5, max: 1440 },
  articlesPerWebsite: { type: Number, default: 20, min: 1, max: 100 },
}, { timestamps: true });

module.exports = mongoose.model('Settings', settingsSchema);
