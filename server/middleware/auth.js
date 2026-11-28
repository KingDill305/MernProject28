// JSON Web Token helpers. /api/login hands out a signed token; protected routes
// read it from the "Authorization: Bearer <token>" header and look the user up
// again so role changes (e.g. an admin revoking club-leader access) apply at once.
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

let SECRET = process.env.JWT_SECRET;
if (!SECRET) {
  SECRET = crypto.randomBytes(32).toString('hex');
  if (process.env.NODE_ENV !== 'test')
    console.warn('JWT_SECRET is not set; using a random one. Everyone is logged out when the server restarts.');
}

const ROLES = ['student', 'leader', 'admin'];
const roleOf = (user) => (ROLES.includes(user?.Role) ? user.Role : 'student');
const canCreateClubs = (user) => ['leader', 'admin'].includes(roleOf(user));

const signToken = (user) =>
  jwt.sign({ sub: String(user._id), role: roleOf(user) }, SECRET, { expiresIn: '7d' });

// Sets req.user to the logged-in user document, or answers 401.
async function requireAuth(req, res, next) {
  try {
    const header = req.get('Authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Log in first' });

    let payload;
    try {
      payload = jwt.verify(token, SECRET);
    } catch {
      return res.status(401).json({ error: 'Your session has expired. Log in again.' });
    }
    const user = await mongoose.models.User.findById(payload.sub);
    if (!user) return res.status(401).json({ error: 'Account no longer exists' });
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

function requireAdmin(req, res, next) {
  if (roleOf(req.user) !== 'admin') return res.status(403).json({ error: 'Admins only' });
  next();
}

module.exports = { ROLES, roleOf, canCreateClubs, signToken, requireAuth, requireAdmin };

// Like requireAuth, but never blocks: sets req.user when a valid token is sent.
// Used on the club/event routes so admins can manage any club or event.
async function optionalAuth(req, res, next) {
  const header = req.get('Authorization') || '';
  if (!header.startsWith('Bearer ')) return next();
  try {
    const payload = jwt.verify(header.slice(7), SECRET);
    req.user = await mongoose.models.User.findById(payload.sub);
  } catch {
    /* bad or expired token: treat as logged out */
  }
  next();
}

const isAdmin = (req) => roleOf(req.user) === 'admin';

module.exports.optionalAuth = optionalAuth;
module.exports.isAdmin = isAdmin;
