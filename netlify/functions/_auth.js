// ============================================================================
// _auth.js — shared JWT session verification helper used by every protected
// function. JWT_SECRET is read from Netlify Environment Variables only.
// ============================================================================
const jwt = require('jsonwebtoken');

function requireAuth(event) {
  const header = event.headers.authorization || event.headers.Authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    const err = new Error('Missing Authorization header.');
    err.statusCode = 401;
    throw err;
  }
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    const err = new Error('JWT_SECRET is not configured on the server.');
    err.statusCode = 500;
    throw err;
  }
  try {
    return jwt.verify(token, secret);
  } catch (e) {
    const err = new Error('Invalid or expired session token.');
    err.statusCode = 401;
    throw err;
  }
}

function signSession(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not configured on the server.');
  return jwt.sign(
    { UserID: user.UserID, Role: user.Role, RegionID: user.RegionID, Name: user.Name, Email: user.Email },
    secret,
    { expiresIn: '30d' } // long-lived: field agronomists in weak-connectivity areas should not be forced to re-login often
  );
}

module.exports = { requireAuth, signSession };
