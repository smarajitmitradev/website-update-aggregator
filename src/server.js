require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('node:path');
const mongoose = require('mongoose');
const connectDatabase = require('./config/db');
const apiRoutes = require('./routes/api');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const startScheduler = require('./jobs/scheduler');

const app = express();
const origins = (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((item) => item.trim()).filter(Boolean);

app.disable('x-powered-by');
if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  // Website logos and article images are loaded from the source sites.
  contentSecurityPolicy: { directives: { 'img-src': ["'self'", 'data:', 'https:'] } },
}));
app.use(cors({
  origin(origin, callback) {
    if (!origin || origins.includes(origin)) return callback(null, true);
    callback(Object.assign(new Error('Origin is not allowed by CORS'), { status: 403 }));
  },
}));
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads'), { dotfiles: 'deny', maxAge: '1d' }));
app.use('/api/auth/login', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many login attempts. Please try again later.' },
}));
app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
}));
app.get('/health', (req, res) => {
  const healthy = mongoose.connection.readyState === 1;
  res.status(healthy ? 200 : 503).json({ status: healthy ? 'ok' : 'database unavailable' });
});
app.use('/api', apiRoutes);
// In production the built frontend is placed in ./public and served from the same domain.
const publicDir = path.join(__dirname, '..', 'public');
app.use(express.static(publicDir));
app.get('*', (req, res, next) => {
  if (req.path === '/api' || req.path.startsWith('/api/') || req.path.startsWith('/uploads/') || !req.accepts('html')) return next();
  res.sendFile(path.join(publicDir, 'index.html'), (error) => { if (error) next(); });
});
app.use(notFound);
app.use(errorHandler);

const port = Number(process.env.PORT) || 5000;
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be set to a random value of at least 32 characters');
}
let httpServer;
connectDatabase().then(() => {
  startScheduler();
  httpServer = app.listen(port, () => console.log(`API listening on port ${port}`));
}).catch((error) => {
  console.error(`Server startup failed: ${error.message}`);
  process.exitCode = 1;
});

async function shutdown(signal) {
  console.log(`${signal} received; shutting down`);
  if (httpServer) await new Promise((resolve) => httpServer.close(resolve));
  await mongoose.disconnect();
  process.exit(0);
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));

module.exports = app;
