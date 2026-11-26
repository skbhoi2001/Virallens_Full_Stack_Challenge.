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

const limiter = (windowMs, limit, message) =>
  rateLimit({ windowMs, limit, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: message } });

app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/auth', limiter(15 * 60_000, 50, 'Too many auth attempts, try again later'), require('./routes/auth'));
app.use('/chat/send', limiter(60_000, 20, 'Too many messages, slow down a little'));
app.use('/chat', limiter(60_000, 120, 'Too many requests, slow down a little'), require('./routes/chat'));

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
app.use(require('./middleware/error'));

module.exports = app;
