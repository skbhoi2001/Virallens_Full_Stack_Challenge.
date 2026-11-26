const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const User = require('../models/User');
const auth = require('../middleware/auth');
const { jwtSecret, jwtExpiresIn } = require('../config/env');

const emailField = z
  .string({ error: 'Email is required' })
  .trim()
  .toLowerCase()
  .min(1, 'Email is required')
  .email('Enter a valid email');

const signupSchema = z.object({
  email: emailField,
  password: z
    .string({ error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters'),
});

// Login only checks shape (no length policy), so the rule for new passwords isn't applied to existing ones.
const loginSchema = z.object({
  email: emailField,
  password: z.string({ error: 'Password is required' }).min(1, 'Password is required').max(128),
});

const sign = (user) => jwt.sign({ sub: user._id.toString() }, jwtSecret, { expiresIn: jwtExpiresIn });

router.post('/signup', async (req, res) => {
  const { email, password } = signupSchema.parse(req.body ?? {}); // 400 on invalid input
  if (await User.exists({ email })) return res.status(409).json({ error: 'Email already in use' });
  const user = await User.create({ email, passwordHash: await bcrypt.hash(password, 12) });
  res.status(201).json({ token: sign(user), user: user.toPublic() });
});

router.post('/login', async (req, res) => {
  const { email, password } = loginSchema.parse(req.body ?? {}); // 400 on missing/malformed input
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  res.json({ token: sign(user), user: user.toPublic() });
});

router.get('/me', auth, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  res.json({ user: user.toPublic() });
});

module.exports = router;
