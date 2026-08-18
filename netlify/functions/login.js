// ============================================================================
// login.js — POST /api/login { email, password } -> { token, user }
// Verifies the bcrypt password hash server-side; no credentials ever touch
// frontend JS beyond the entered email/password itself.
// ============================================================================
const bcrypt = require('bcryptjs');
const { query, jsonResponse, notConfiguredResponse } = require('./_db');
const { signSession } = require('./_auth');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed' });

  let body;
  try { body = JSON.parse(event.body || '{}'); } catch (e) { return jsonResponse(400, { error: 'Invalid JSON body' }); }
  const { email, password } = body;
  if (!email || !password) return jsonResponse(400, { error: 'Email and password are required.' });

  try {
    const result = await query(
      `SELECT u.UserID, u.Name, u.Email, u.PasswordHash, u.Role, u.RegionID, r.RegionName, u.CountryID, u.Active
       FROM Users u LEFT JOIN Regions r ON u.RegionID = r.RegionID
       WHERE LOWER(u.Email) = LOWER($1)`,
      [email]
    );
    const row = result.rows[0];
    if (!row || !row.active) return jsonResponse(401, { error: 'Invalid email or password.' });

    const match = await bcrypt.compare(password, row.passwordhash);
    if (!match) return jsonResponse(401, { error: 'Invalid email or password.' });

    const user = {
      UserID: row.userid, Name: row.name, Email: row.email, Role: row.role,
      RegionID: row.regionid, Region: row.regionname, CountryID: row.countryid,
    };
    const token = signSession(user);
    await query(`UPDATE Users SET LastLoginAt = now() WHERE UserID = $1`, [user.UserID]);

    return jsonResponse(200, { token, user });
  } catch (e) {
    if (e.notConfigured) return notConfiguredResponse();
    console.error('login error', e);
    return jsonResponse(500, { error: 'Login failed due to a server error.' });
  }
};
