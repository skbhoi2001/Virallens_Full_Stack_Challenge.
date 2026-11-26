const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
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
const health = (_req, res) => res.json({ ok: true, uptime: Math.round(process.uptime()) });
app.get('/health', health); // used by Render's health check
app.get('/status', health); // same thing; some browser ad blockers block URLs containing "/health"

// Brute-force protection on login; only failed attempts count (successful logins are skipped).
// 1) per IP + email: locks out guessing on one account without blocking everyone else on a shared IP.
const loginEmail = (req) => String(req.body?.email || '').trim().toLowerCase().slice(0, 254);
app.use(
  '/auth/login',
  limiter(15 * 60_000, 10, 'Too many failed login attempts for this account. Try again in 15 minutes.', {
    skipSuccessfulRequests: true,
    keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${loginEmail(req)}`,
  })
);
// 2) per IP, much looser: stops one client from trying many different accounts.
app.use(
  '/auth/login',
  limiter(15 * 60_000, 100, 'Too many failed login attempts from this network. Try again later.', {
    skipSuccessfulRequests: true,
  })
);
app.use('/auth/signup', limiter(60 * 60_000, 10, 'Too many accounts created from this IP. Try again later.'));
app.use('/auth', limiter(15 * 60_000, 100, 'Too many requests, try again later'), require('./routes/auth'));
app.use('/chat/send', limiter(60_000, 20, 'Too many messages, slow down a little'));
app.use('/chat', limiter(60_000, 120, 'Too many requests, slow down a little'), require('./routes/chat'));

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
app.use(require('./middleware/error'));

module.exports = app;
