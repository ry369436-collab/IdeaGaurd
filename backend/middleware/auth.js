import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';

export function getJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim()) {
    return process.env.JWT_SECRET.trim();
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production.');
  }
  return 'ideaguard-dev-jwt-secret-change-me';
}

export function signToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ error: 'Missing authentication token.' });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findById(decoded.sub);
    if (!user) {
      return res.status(401).json({ error: 'Account not found. Please sign in again.' });
    }
    req.user = user;
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired sign-in token. Please sign in again.' });
  }
}

export async function optionalAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      if (token) {
        const decoded = jwt.verify(token, getJwtSecret());
        const user = await User.findById(decoded.sub);
        if (user) req.user = user;
      }
    }
  } catch {
    // Ignore invalid optional token
  }
  return next();
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }
    return next();
  };
}

export function isProfessorForForm(form, user) {
  if (!form || !user) return false;
  // Strict server-side RBAC: CRs and Students can NEVER override/approve/reject flagged ideas.
  if (user.role !== 'PROFESSOR') return false;
  const uid = user._id.toString();
  const profIds = Array.isArray(form.professorIds) ? form.professorIds.map((id) => id.toString()) : [];
  if (profIds.includes(uid)) return true;
  if (form.creatorId && form.creatorId.toString() === uid && form.creatorRole === 'PROFESSOR') return true;
  if (
    form.professorEmail &&
    user.email &&
    form.professorEmail.toLowerCase() === user.email.toLowerCase()
  ) {
    return true;
  }
  return false;
}

export function canManageForm(form, user) {
  if (!form || !user) return false;
  const uid = user._id.toString();
  const profIds = Array.isArray(form.professorIds) ? form.professorIds.map((id) => id.toString()) : [];
  if (form.creatorId && form.creatorId.toString() === uid) return true;
  if (profIds.includes(uid)) return true;
  if (
    user.role === 'PROFESSOR' &&
    form.professorEmail &&
    user.email &&
    form.professorEmail.toLowerCase() === user.email.toLowerCase()
  ) {
    return true;
  }
  return false;
}
