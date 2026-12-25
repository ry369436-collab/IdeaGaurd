import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = Router();
const VALID_ROLES = new Set(['PROFESSOR', 'CR', 'STUDENT']);

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim().slice(0, 120);
    const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 200);
    const password = String(req.body?.password || '');
    const rawRole = String(req.body?.role || 'STUDENT').trim().toUpperCase();
    const role = VALID_ROLES.has(rawRole) ? rawRole : 'STUDENT';
    const rollNumber = String(req.body?.rollNumber || '').trim().slice(0, 40);

    if (!name || !email || !email.includes('@')) {
      return res.status(400).json({ error: 'Valid name and email are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role,
      rollNumber,
    });

    const token = signToken(user);
    return res.status(201).json({ token, user: user.toJSON() });
  } catch (err) {
    console.error('POST /api/auth/register error:', err);
    return res.status(500).json({ error: 'Failed to create account.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(user);
    return res.json({ token, user: user.toJSON() });
  } catch (err) {
    console.error('POST /api/auth/login error:', err);
    return res.status(500).json({ error: 'Failed to sign in.' });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user.toJSON() });
});

// PATCH /api/auth/me (update profile name/roll number only; role cannot be self-elevated after registration)
router.patch('/me', requireAuth, async (req, res) => {
  try {
    if (req.body?.name !== undefined) {
      const name = String(req.body.name).trim().slice(0, 120);
      if (!name) return res.status(400).json({ error: 'Name cannot be empty.' });
      req.user.name = name;
    }
    if (req.body?.rollNumber !== undefined) {
      req.user.rollNumber = String(req.body.rollNumber).trim().slice(0, 40);
    }
    await req.user.save();
    return res.json({ user: req.user.toJSON() });
  } catch (err) {
    console.error('PATCH /api/auth/me error:', err);
    return res.status(500).json({ error: 'Failed to update profile.' });
  }
});

export default router;
