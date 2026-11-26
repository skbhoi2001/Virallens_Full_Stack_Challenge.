const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const User = require('../models/User');
const auth = require('../middleware/auth');
const { jwtSecret, jwtExpiresIn } = require('../config/env');

const credentials = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

const sign = (user) => jwt.sign({ sub: user._id.toString() }, jwtSecret, { expiresIn: jwtExpiresIn });

router.post('/signup', async (req, res) => {
  const { email, password } = credentials.parse(req.body ?? {});
  if (await User.exists({ email })) return res.status(409).json({ error: 'Email already in use' });
  const user = await User.create({ email, passwordHash: await bcrypt.hash(password, 12) });
  res.status(201).json({ token: sign(user), user: user.toPublic() });
});

router.post('/login', async (req, res) => {
  const parsed = credentials.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(401).json({ error: 'Invalid email or password' });
  const { email, password } = parsed.data;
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
