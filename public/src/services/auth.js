// ============================================================================
// auth.js — session management. Talks to the server via api.js for real
// login, but also supports a local "demo mode" fallback (using data-seed.js)
// so the app remains fully explorable offline / without a backend configured
// yet — this matters because the spec requires the app to "work effectively
// in areas with weak internet connectivity" from the very first login.
// ============================================================================

import { DB } from './db.js';
import { Api } from './api.js';
import { DEMO_USERS } from '../data-seed.js';

let currentUser = null;

export async function restoreSession() {
  const session = await DB.get('session', 'current');
  if (session && session.user) {
    currentUser = session.user;
    return currentUser;
  }
  return null;
}

export function getCurrentUser() {
  return currentUser;
}

export async function login(email, password) {
  // Try the real backend first (works when online and DATABASE_URL is set).
  try {
    const result = await Api.login(email, password);
    if (result && result.token && result.user) {
      currentUser = result.user;
      await DB.put('session', { key: 'current', user: result.user, token: result.token });
      await DB.logAudit(result.user, 'login', 'session', result.user.UserID);
      return { ok: true, user: result.user };
    }
  } catch (e) {
    // fall through to demo-mode login below (offline, or backend not configured yet)
  }

  const demo = DEMO_USERS.find(
    (u) => u.Email.toLowerCase() === String(email).toLowerCase() && u.password === password
  );
  if (demo) {
    const user = { ...demo };
    delete user.password;
    currentUser = user;
    await DB.put('session', { key: 'current', user, token: 'demo-local-token' });
    await DB.logAudit(user, 'login (demo/offline mode)', 'session', user.UserID);
    return { ok: true, user, demoMode: true };
  }

  return { ok: false, error: 'Invalid email or password.' };
}

export async function logout() {
  if (currentUser) await DB.logAudit(currentUser, 'logout', 'session', currentUser.UserID);
  currentUser = null;
  await DB.del('session', 'current');
}

export function hasRole(...roles) {
  return currentUser && roles.includes(currentUser.Role);
}
