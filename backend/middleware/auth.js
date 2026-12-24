const crypto = require('crypto');
const jwt = require('jsonwebtoken');

// In production a real JWT_SECRET is required (fail closed). In local development,
// a random per-process secret is used so there is never a guessable shared default.
let devSecret;
function getJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET is not set');
  }
  if (!devSecret) {
    devSecret = crypto.randomBytes(32).toString('hex');
    console.warn('[auth] JWT_SECRET not set; using a random development-only secret.');
  }
  return devSecret;
}

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.sendStatus(401);

  let secret;
  try {
    secret = getJwtSecret();
  } catch (err) {
    console.error('[auth]', err.message);
    return res.status(500).json({ error: 'Server misconfigured' });
  }

  jwt.verify(token, secret, { algorithms: ['HS256'] }, (err, user) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
};

// Basic in-memory rate limiter (per serverless instance), no extra dependency.
function rateLimit({ windowMs, max }) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || 'unknown';
    const entry = hits.get(key);
    if (!entry || now - entry.start > windowMs) {
      hits.set(key, { start: now, count: 1 });
      if (hits.size > 10000) {
        for (const [k, v] of hits) if (now - v.start > windowMs) hits.delete(k);
      }
      return next();
    }
    entry.count += 1;
    if (entry.count > max) {
      return res.status(429).json({ error: 'Too many requests. Please try again later.' });
    }
    return next();
  };
}

module.exports = { getJwtSecret, authenticateToken, rateLimit };
