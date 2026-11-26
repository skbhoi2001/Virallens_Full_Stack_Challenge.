const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { clientUrls, isProd } = require('./config/env');

const app = express();

if (isProd) app.set('trust proxy', 1); // behind Render/Railway proxy: real client IP for rate limiting

app.use(helmet());
app.use(cors({ origin: clientUrls }));
app.use(express.json({ limit: '10kb' }));

const limiter = (windowMs, limit, message, extra = {}) =>
  rateLimit({ windowMs, limit, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: message }, ...extra });

app.get('/', (_req, res) =>
  res.json({ name: 'AI Support Agent API', status: 'ok', health: '/health', endpoints: ['/auth', '/chat'] })
);
app.get('/health', (_req, res) => res.json({ ok: true, uptime: Math.round(process.uptime()) }));

// Brute-force protection: only failed logins count (successful ones are skipped).
app.use('/auth/login', limiter(15 * 60_000, 10, 'Too many failed login attempts. Try again in 15 minutes.', { skipSuccessfulRequests: true }));
app.use('/auth/signup', limiter(60 * 60_000, 10, 'Too many accounts created from this IP. Try again later.'));
app.use('/auth', limiter(15 * 60_000, 100, 'Too many requests, try again later'), require('./routes/auth'));
app.use('/chat/send', limiter(60_000, 20, 'Too many messages, slow down a little'));
app.use('/chat', limiter(60_000, 120, 'Too many requests, slow down a little'), require('./routes/chat'));

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
app.use(require('./middleware/error'));

module.exports = app;
