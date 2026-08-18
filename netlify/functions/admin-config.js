// ============================================================================
// admin-config.js — POST /api/admin/config
// Administrator-only: manage EmailRecipients and AppConfig (Section 2
// Administrator "Configure email recipients", "Manage system settings").
// netlify.toml routes /api/admin/config -> this function.
// ============================================================================
const { query, jsonResponse, notConfiguredResponse } = require('./_db');
const { requireAuth } = require('./_auth');

exports.handler = async (event) => {
  let session;
  try { session = requireAuth(event); } catch (e) { return jsonResponse(e.statusCode || 401, { error: e.message }); }
  if (session.Role !== 'admin') return jsonResponse(403, { error: 'Only Administrators can update system configuration.' });
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed' });

  try {
    const body = JSON.parse(event.body || '{}');

    if (Array.isArray(body.emailRecipients)) {
      for (const r of body.emailRecipients) {
        await query(
          `INSERT INTO EmailRecipients (RecipientID, RegionID, RecipientRole, Name, Email, Active)
           VALUES (gen_random_uuid(), $1, $2, $3, $4, TRUE)`,
          [r.regionId || null, r.role || 'CC', r.name || null, r.email]
        );
      }
    }

    if (body.appConfig && typeof body.appConfig === 'object') {
      for (const [key, value] of Object.entries(body.appConfig)) {
        await query(
          `INSERT INTO AppConfig (ConfigKey, ConfigValue) VALUES ($1, $2)
           ON CONFLICT (ConfigKey) DO UPDATE SET ConfigValue = EXCLUDED.ConfigValue, UpdatedAt = now()`,
          [key, String(value)]
        );
      }
    }

    return jsonResponse(200, { ok: true });
  } catch (e) {
    if (e.notConfigured) return notConfiguredResponse();
    console.error('admin-config error', e);
    return jsonResponse(500, { error: 'Failed to update configuration.' });
  }
};
