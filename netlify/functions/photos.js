// ============================================================================
// photos.js — POST /api/photos
// Accepts a compressed photo (dataURL) from the client and stores it. In
// production, swap the `FileURL = payload.FileURL` line for an upload to
// durable object storage (S3/Cloudinary/Netlify Large Media) and store the
// resulting URL instead of the raw data: URL, to keep the database small.
// This function is intentionally storage-agnostic so that swap is a
// one-line change with no impact on the frontend contract.
// ============================================================================
const { query, jsonResponse, notConfiguredResponse } = require('./_db');
const { requireAuth } = require('./_auth');

exports.handler = async (event) => {
  let session;
  try { session = requireAuth(event); } catch (e) { return jsonResponse(e.statusCode || 401, { error: e.message }); }
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Method not allowed' });

  try {
    const p = JSON.parse(event.body || '{}');
    if (!p.PhotoID || !p.FileURL) return jsonResponse(400, { error: 'PhotoID and FileURL are required.' });

    const result = await query(
      `INSERT INTO Photos (PhotoID, ActivityID, Category, FileURL, Latitude, Longitude, DateTime, Caption, AgronomistID, ClientLocalID)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (PhotoID) DO NOTHING
       RETURNING PhotoID`,
      [p.PhotoID, p.ActivityID || null, p.Category || 'other', p.FileURL, p.Latitude || null,
       p.Longitude || null, p.DateTime || new Date().toISOString(), p.Caption || null,
       p.AgronomistID || session.UserID, p.PhotoID]
    );
    return jsonResponse(200, { photoId: p.PhotoID, stored: result.rowCount > 0 });
  } catch (e) {
    if (e.notConfigured) return notConfiguredResponse();
    console.error('photos error', e);
    return jsonResponse(500, { error: 'Photo upload failed.' });
  }
};
