// ============================================================================
// _db.js — shared Postgres connection pool for Netlify Functions.
// Reads DATABASE_URL from Netlify Environment Variables (never hard-coded,
// never committed — see .env.example). If DATABASE_URL is not set, every
// function that needs the DB returns a clear "not configured" error instead
// of crashing, so the frontend can detect this and keep working in
// offline/demo mode (see public/src/services/auth.js demo fallback).
// ============================================================================
const { Pool } = require('pg');

let pool = null;

function getPool() {
  if (!process.env.DATABASE_URL) return null;
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_URL.includes('sslmode=disable') ? false : { rejectUnauthorized: false },
      max: 3,
    });
  }
  return pool;
}

async function query(text, params) {
  const p = getPool();
  if (!p) {
    const err = new Error('Database is not configured (DATABASE_URL missing).');
    err.notConfigured = true;
    throw err;
  }
  return p.query(text, params);
}

function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

function notConfiguredResponse() {
  return jsonResponse(503, { error: 'Backend database is not configured yet. Set DATABASE_URL in Netlify environment variables.', offline: true });
}

module.exports = { getPool, query, jsonResponse, notConfiguredResponse };
