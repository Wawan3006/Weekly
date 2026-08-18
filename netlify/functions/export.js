// ============================================================================
// export.js — GET /api/export/:type?week=&year=&agronomistId=
// Section 22 Data Export: server-side CSV export for authoritative/bulk data
// (client-side export.js in the frontend covers offline CSV/Excel/PDF for
// locally-held data; this endpoint covers exporting the full server dataset
// once online, e.g. a manager exporting all agronomists' activity data).
// Supported :type values: activities | farmer-visits | trainings |
// supplier-visits | action-plans | gps-locations
// ============================================================================
const { query, jsonResponse, notConfiguredResponse } = require('./_db');
const { requireAuth } = require('./_auth');

function toCsv(rows) {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const escapeCell = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(',')].concat(rows.map((r) => headers.map((h) => escapeCell(r[h])).join(','))).join('\n');
}

const QUERIES = {
  'activities': 'SELECT * FROM Activities ORDER BY ActivityDate DESC',
  'farmer-visits': 'SELECT fv.*, a.ActivityDate, a.Location FROM FarmerVisits fv JOIN Activities a ON fv.ActivityID = a.ActivityID ORDER BY a.ActivityDate DESC',
  'trainings': 'SELECT t.*, a.ActivityDate, a.Location FROM Trainings t JOIN Activities a ON t.ActivityID = a.ActivityID ORDER BY a.ActivityDate DESC',
  'supplier-visits': 'SELECT sv.*, a.ActivityDate, a.Location FROM SupplierVisits sv JOIN Activities a ON sv.ActivityID = a.ActivityID ORDER BY a.ActivityDate DESC',
  'action-plans': 'SELECT * FROM ActionPlans ORDER BY DueDate',
  'gps-locations': 'SELECT ActivityID, ActivityType, Location, Latitude, Longitude, GPSAccuracy, ActivityDate FROM Activities WHERE Latitude IS NOT NULL ORDER BY ActivityDate DESC',
};

exports.handler = async (event) => {
  let session;
  try { session = requireAuth(event); } catch (e) { return jsonResponse(e.statusCode || 401, { error: e.message }); }
  if (!['manager', 'admin'].includes(session.Role)) return jsonResponse(403, { error: 'Only managers/admins can export server-wide data.' });

  const pathParts = event.path.split('/').filter(Boolean);
  const type = pathParts[pathParts.indexOf('export') + 1];
  const sql = QUERIES[type];
  if (!sql) return jsonResponse(400, { error: `Unknown export type: ${type}` });

  try {
    const result = await query(sql);
    const csv = toCsv(result.rows);
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'text/csv', 'Content-Disposition': `attachment; filename="${type}.csv"` },
      body: csv,
    };
  } catch (e) {
    if (e.notConfigured) return notConfiguredResponse();
    console.error('export error', e);
    return jsonResponse(500, { error: 'Export failed.' });
  }
};
