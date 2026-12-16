const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { body, param, query, validationResult } = require('express-validator');
const Admin = require('../models/Admin');
const Website = require('../models/Website');
const Update = require('../models/Update');
const Settings = require('../models/Settings');
const requireAuth = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const { fetchWebsite } = require('../utils/fetchWebsite');
const { resolvePublicHost } = require('../utils/safeFetch');
const { encryptSecret } = require('../utils/secrets');

const router = express.Router();
const categories = ['Technology', 'Business', 'Science', 'Design', 'Entertainment', 'News', 'General'];
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg, errors: errors.array() });
  next();
};
const optionalAuth = (req, res, next) => {
  if (req.get('authorization')) return requireAuth(req, res, next);
  next();
};

function validHttpUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

function createSlug(name) {
  return name.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'website';
}

async function validateExternalUrl(value) {
  if (!validHttpUrl(value)) throw new Error('Enter a valid HTTP(S) URL without credentials');
  const parsed = new URL(value);
  await resolvePublicHost(parsed.hostname);
  return true;
}

function publicWebsite(website) {
  return {
    _id: website._id, name: website.name, slug: website.slug, url: website.url,
    logo: website.logo, description: website.description, category: website.category,
    createdAt: website.createdAt,
  };
}

function adminWebsite(website) {
  return {
    ...publicWebsite(website), rssFeedUrl: website.rssFeedUrl, apiUrl: website.apiUrl,
    isActive: website.isActive, lastFetchedAt: website.lastFetchedAt,
    nextFetchAt: website.nextFetchAt, fetchStatus: website.fetchStatus, fetchError: website.fetchError,
  };
}

router.post('/auth/login', [
  body('email').isEmail().normalizeEmail().withMessage('Enter a valid email address'),
  body('password').isString().isLength({ min: 1, max: 200 }),
], validate, asyncHandler(async (req, res) => {
  const admin = await Admin.findOne({ email: req.body.email }).select('+password');
  if (!admin || !(await bcrypt.compare(req.body.password, admin.password))) {
    return res.status(401).json({ message: 'Email or password is incorrect' });
  }
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
  const token = jwt.sign({ sub: admin.id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
  res.json({ token, admin: { id: admin.id, name: admin.name, email: admin.email } });
}));

router.get('/auth/me', requireAuth, asyncHandler(async (req, res) => {
  const admin = await Admin.findById(req.adminId).select('name email createdAt');
  if (!admin) return res.status(401).json({ message: 'Administrator no longer exists' });
  res.json({ admin });
}));

router.post('/auth/change-password', requireAuth, [
  body('currentPassword').isString().isLength({ min: 1, max: 200 }),
  body('newPassword').isString().isLength({ min: 12, max: 200 }).withMessage('New password must be at least 12 characters'),
], validate, asyncHandler(async (req, res) => {
  const admin = await Admin.findById(req.adminId).select('+password');
  if (!admin || !(await bcrypt.compare(req.body.currentPassword, admin.password))) {
    return res.status(400).json({ message: 'Current password is incorrect' });
  }
  admin.password = await bcrypt.hash(req.body.newPassword, 12);
  await admin.save();
  res.json({ message: 'Password changed successfully' });
}));

router.put('/auth/profile', requireAuth, [
  body('name').trim().isLength({ min: 2, max: 100 }),
  body('email').isEmail().normalizeEmail(),
], validate, asyncHandler(async (req, res) => {
  const admin = await Admin.findById(req.adminId);
  if (!admin) return res.status(404).json({ message: 'Administrator not found' });
  admin.name = req.body.name;
  admin.email = req.body.email;
  await admin.save();
  res.json({ admin: { id: admin.id, name: admin.name, email: admin.email } });
}));

router.get('/websites', optionalAuth, asyncHandler(async (req, res) => {
  const filter = req.adminId ? {} : { isActive: true };
  if (req.query.active === 'true') filter.isActive = true;
  if (req.query.category) filter.category = req.query.category;
  const websites = await Website.find(filter).sort({ name: 1 }).lean();
  res.json({ websites: websites.map(req.adminId ? adminWebsite : publicWebsite) });
}));

router.get('/websites/slug/:slug', asyncHandler(async (req, res) => {
  const website = await Website.findOne({ slug: req.params.slug, isActive: true }).lean();
  if (!website) return res.status(404).json({ message: 'Website not found' });
  res.json({ website: publicWebsite(website) });
}));

router.get('/websites/:id', optionalAuth, param('id').isMongoId(), validate, asyncHandler(async (req, res) => {
  const website = await Website.findById(req.params.id).lean();
  if (!website || (!req.adminId && !website.isActive)) return res.status(404).json({ message: 'Website not found' });
  res.json({ website: req.adminId ? adminWebsite(website) : publicWebsite(website) });
}));

router.post('/websites', requireAuth, [
  body('name').trim().isLength({ min: 2, max: 120 }),
  body('url').custom(validateExternalUrl),
  body('rssFeedUrl').optional({ checkFalsy: true }).custom(validateExternalUrl),
  body('apiUrl').optional({ checkFalsy: true }).custom(validateExternalUrl),
  body('apiToken').optional().isString().isLength({ max: 2000 }).custom((value, { req }) => !value || Boolean(req.body.apiUrl)).withMessage('An API URL is required when providing a bearer token'),
  body('logo').optional({ checkFalsy: true }).custom(validateExternalUrl).withMessage('Logo must be a public HTTP(S) URL'),
  body('description').optional().isString().isLength({ max: 1000 }),
  body('category').optional().isString().isLength({ max: 60 }),
  body('isActive').optional().isBoolean(),
], validate, asyncHandler(async (req, res) => {
  const baseSlug = createSlug(req.body.name);
  let slug = baseSlug;
  for (let suffix = 2; await Website.exists({ slug }); suffix += 1) slug = `${baseSlug}-${suffix}`;
  const website = await Website.create({
    name: req.body.name,
    slug,
    url: new URL(req.body.url).toString(),
    rssFeedUrl: req.body.rssFeedUrl || '',
    apiUrl: req.body.apiUrl || '',
    apiTokenEncrypted: encryptSecret(req.body.apiToken || ''),
    logo: req.body.logo || '',
    description: req.body.description || '',
    category: req.body.category || 'General',
    isActive: req.body.isActive !== false,
    nextFetchAt: new Date(),
  });
  if (website.isActive) fetchWebsite(website._id).catch((error) => console.error(`Initial fetch failed for ${website.name}: ${error.message}`));
  res.status(201).json({ website: adminWebsite(website), message: 'Website added; its first check has started' });
}));

router.put('/websites/:id', requireAuth, [
  param('id').isMongoId(),
  body('name').optional().trim().isLength({ min: 2, max: 120 }),
  body('url').optional().custom(validateExternalUrl),
  body('rssFeedUrl').optional({ checkFalsy: true }).custom(validateExternalUrl),
  body('apiUrl').optional({ checkFalsy: true }).custom(validateExternalUrl),
  body('apiToken').optional().isString().isLength({ max: 2000 }).custom((value, { req }) => !value || Boolean(req.body.apiUrl)).withMessage('An API URL is required when providing a bearer token'),
  body('logo').optional({ checkFalsy: true }).custom(validateExternalUrl).withMessage('Logo must be a public HTTP(S) URL'),
  body('description').optional().isString().isLength({ max: 1000 }),
  body('category').optional().isString().isLength({ max: 60 }),
  body('isActive').optional().isBoolean(),
], validate, asyncHandler(async (req, res) => {
  const website = await Website.findById(req.params.id);
  if (!website) return res.status(404).json({ message: 'Website not found' });
  const allowed = ['name', 'url', 'rssFeedUrl', 'apiUrl', 'logo', 'description', 'category', 'isActive'];
  allowed.forEach((key) => {
    if (req.body[key] !== undefined) website[key] = req.body[key];
  });
  if (req.body.apiToken) website.apiTokenEncrypted = encryptSecret(req.body.apiToken);
  if (req.body.apiUrl === '') website.apiTokenEncrypted = '';
  if (req.body.name) {
    const baseSlug = createSlug(req.body.name);
    let slug = baseSlug;
    for (let suffix = 2; await Website.exists({ slug, _id: { $ne: website._id } }); suffix += 1) slug = `${baseSlug}-${suffix}`;
    website.slug = slug;
  }
  if (website.isActive) website.nextFetchAt = new Date();
  await website.save();
  res.json({ website: adminWebsite(website) });
}));

router.delete('/websites/:id', requireAuth, param('id').isMongoId(), validate, asyncHandler(async (req, res) => {
  const website = await Website.findByIdAndDelete(req.params.id);
  if (!website) return res.status(404).json({ message: 'Website not found' });
  await Update.deleteMany({ websiteId: website._id });
  res.json({ message: 'Website and its collected updates were deleted' });
}));

router.post('/websites/:id/fetch', requireAuth, param('id').isMongoId(), validate, asyncHandler(async (req, res) => {
  const result = await fetchWebsite(req.params.id);
  res.json({ message: 'Website check completed', ...result });
}));

router.patch('/websites/:id/status', requireAuth, [
  param('id').isMongoId(),
  body('isActive').isBoolean(),
], validate, asyncHandler(async (req, res) => {
  const website = await Website.findByIdAndUpdate(req.params.id, {
    isActive: req.body.isActive,
    nextFetchAt: req.body.isActive ? new Date() : null,
  }, { returnDocument: 'after', runValidators: true });
  if (!website) return res.status(404).json({ message: 'Website not found' });
  res.json({ website: adminWebsite(website) });
}));

router.get('/updates', optionalAuth, [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('websiteId').optional({ checkFalsy: true }).isMongoId(),
  query('from').optional({ checkFalsy: true }).isISO8601(),
  query('to').optional({ checkFalsy: true }).isISO8601(),
  query('sort').optional({ checkFalsy: true }).isIn(['newest', 'oldest']),
], validate, asyncHandler(async (req, res) => {
  const page = Number(req.query.page) || 1;
  const limit = Math.min(Number(req.query.limit) || 20, 100);
  const filter = {};
  if (req.adminId) {
    if (req.query.websiteId) filter.websiteId = req.query.websiteId;
  } else {
    const activeWebsiteIds = await Website.find({ isActive: true }).distinct('_id');
    filter.websiteId = { $in: req.query.websiteId
      ? (activeWebsiteIds.some((id) => id.toString() === req.query.websiteId) ? [req.query.websiteId] : [])
      : activeWebsiteIds };
  }
  if (req.query.category) filter.category = req.query.category;
  if (req.query.featured === 'true') filter.isFeatured = true;
  if (req.query.from || req.query.to) {
    filter.publishedAt = {};
    if (req.query.from && !Number.isNaN(Date.parse(req.query.from))) filter.publishedAt.$gte = new Date(req.query.from);
    if (req.query.to && !Number.isNaN(Date.parse(req.query.to))) {
      const end = new Date(req.query.to);
      if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.to)) end.setHours(23, 59, 59, 999);
      filter.publishedAt.$lte = end;
    }
  }
  if (req.query.search) {
    const term = String(req.query.search).trim().slice(0, 100);
    if (term) filter.$or = [
      { title: { $regex: term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
      { description: { $regex: term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
    ];
  }
  const [updates, total] = await Promise.all([
    Update.find(filter).populate('websiteId', 'name slug logo category').sort({
      publishedAt: req.query.sort === 'oldest' ? 1 : -1,
      collectedAt: req.query.sort === 'oldest' ? 1 : -1,
    })
      .skip((page - 1) * limit).limit(limit).lean(),
    Update.countDocuments(filter),
  ]);
  res.json({ updates, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

router.get('/updates/:id', optionalAuth, param('id').isMongoId(), validate, asyncHandler(async (req, res) => {
  const update = await Update.findById(req.params.id).populate('websiteId', 'name slug logo category isActive').lean();
  if (!update || (!req.adminId && !update.websiteId?.isActive)) return res.status(404).json({ message: 'Update not found' });
  if (update.websiteId) delete update.websiteId.isActive;
  res.json({ update });
}));

router.delete('/updates/:id', requireAuth, param('id').isMongoId(), validate, asyncHandler(async (req, res) => {
  const update = await Update.findByIdAndDelete(req.params.id);
  if (!update) return res.status(404).json({ message: 'Update not found' });
  res.json({ message: 'Update deleted' });
}));

router.patch('/updates/:id/featured', requireAuth, [
  param('id').isMongoId(),
  body('isFeatured').isBoolean(),
], validate, asyncHandler(async (req, res) => {
  const update = await Update.findByIdAndUpdate(req.params.id, { isFeatured: req.body.isFeatured }, { returnDocument: 'after' });
  if (!update) return res.status(404).json({ message: 'Update not found' });
  res.json({ update });
}));

router.get('/dashboard/stats', requireAuth, asyncHandler(async (req, res) => {
  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);
  const [websites, updates, today, active, errors] = await Promise.all([
    Website.countDocuments(), Update.countDocuments(), Update.countDocuments({ collectedAt: { $gte: dayStart } }),
    Website.countDocuments({ isActive: true }), Website.countDocuments({ fetchStatus: 'error' }),
  ]);
  res.json({ stats: { websites, updates, today, active, errors } });
}));

router.get('/dashboard/recent-updates', requireAuth, asyncHandler(async (req, res) => {
  const updates = await Update.find().populate('websiteId', 'name slug logo').sort({ collectedAt: -1 }).limit(8).lean();
  res.json({ updates });
}));

router.get('/settings', requireAuth, asyncHandler(async (req, res) => {
  let settings = await Settings.findOne();
  if (!settings) settings = await Settings.create({});
  res.json({ settings });
}));

router.put('/settings', requireAuth, [
  body('fetchInterval').isInt({ min: 5, max: 1440 }),
  body('articlesPerWebsite').isInt({ min: 1, max: 100 }),
], validate, asyncHandler(async (req, res) => {
  const settings = await Settings.findOneAndUpdate({}, {
    fetchInterval: Number(req.body.fetchInterval),
    articlesPerWebsite: Number(req.body.articlesPerWebsite),
  }, { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true });
  res.json({ settings });
}));

router.get('/meta', asyncHandler(async (req, res) => {
  const [categoriesFound, websites] = await Promise.all([
    Update.distinct('category'),
    Website.find({ isActive: true }).select('name slug logo category').sort({ name: 1 }).lean(),
  ]);
  res.json({ categories: [...new Set([...categories, ...categoriesFound])], websites });
}));

module.exports = router;
