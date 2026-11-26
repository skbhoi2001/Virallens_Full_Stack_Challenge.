const router = require('express').Router();
const mongoose = require('mongoose');
const { z } = require('zod');
const Conversation = require('../models/Conversation');
const auth = require('../middleware/auth');
const llm = require('../services/llm');

router.use(auth);

const sendSchema = z.object({
  message: z.string().trim().min(1, 'Message required').max(4000, 'Message is too long'),
  conversationId: z.string().optional().nullable(),
});

const FALLBACK_REPLY = 'Sorry, the assistant is unavailable right now. Please try again in a moment.';

const toDto = (c) => ({
  id: c._id,
  title: c.title,
  createdAt: c.createdAt,
  updatedAt: c.updatedAt,
  messages: c.messages.map((m) => ({ id: m._id, role: m.role, content: m.content, createdAt: m.createdAt, ...(m.error && { error: true }) })),
});

const findOwned = (id, userId) =>
  mongoose.isValidObjectId(id) ? Conversation.findOne({ _id: id, userId }) : null;

router.post('/send', async (req, res) => {
  const { message, conversationId } = sendSchema.parse(req.body ?? {});

  const conv = conversationId
    ? await findOwned(conversationId, req.userId)
    : new Conversation({ userId: req.userId, title: message.slice(0, 40) });
  if (!conv) return res.status(404).json({ error: 'Conversation not found' });

  conv.messages.push({ role: 'user', content: message });

  let reply;
  let failed = false;
  try {
    reply = await llm.reply(conv.messages);
  } catch {
    reply = FALLBACK_REPLY;
    failed = true;
  }
  conv.messages.push({ role: 'assistant', content: reply, ...(failed && { error: true }) });
  await conv.save();

  const dto = toDto(conv);
  res.json({ conversationId: dto.id, title: dto.title, reply, messages: dto.messages });
});

router.get('/history', async (req, res) => {
  const list = await Conversation.find({ userId: req.userId })
    .select('title updatedAt')
    .sort({ updatedAt: -1 })
    .lean();
  res.json(list.map((c) => ({ id: c._id, title: c.title, updatedAt: c.updatedAt })));
});

router.get('/history/:id', async (req, res) => {
  const conv = await findOwned(req.params.id, req.userId);
  if (!conv) return res.status(404).json({ error: 'Conversation not found' });
  res.json(toDto(conv));
});

router.delete('/history/:id', async (req, res) => {
  const conv = await findOwned(req.params.id, req.userId);
  if (!conv) return res.status(404).json({ error: 'Conversation not found' });
  await conv.deleteOne();
  res.status(204).end();
});

module.exports = router;
