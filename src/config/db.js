const mongoose = require('mongoose');
const Admin = require('../models/Admin');
const Website = require('../models/Website');
const Update = require('../models/Update');
const Settings = require('../models/Settings');

async function connectDatabase() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required');
  }
  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });
  await Promise.all([Admin.createIndexes(), Website.createIndexes(), Update.createIndexes(), Settings.createIndexes()]);
  console.log('Connected to MongoDB');
}

module.exports = connectDatabase;
