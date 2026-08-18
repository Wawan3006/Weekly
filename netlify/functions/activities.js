// ============================================================================
// activities.js — GET/POST /api/activities
// GET: list activities (filtered by role: agronomist sees own, manager sees
//      region, admin sees all) with optional ?week=&year=&type=&agronomistId=
// POST: idempotent upsert keyed by ActivityID (client generates the ID
//       offline, so retried syncs never create duplicates) — Section 18
//       "do not lose unsynchronized data" / "idempotent sync".
// ============================================================================
const { query, jsonResponse, notConfiguredResponse } = require('./_db');
const { requireAuth } = require('./_auth');

exports.handler = async (event) => {
  let session;
  try { session = requireAuth(event); } catch (e) { return jsonResponse(e.statusCode || 401, { error: e.message }); }

  try {
    if (event.httpMethod === 'GET') {
      const params = event.queryStringParameters || {};
      const clauses = [];
      const values = [];
      let idx = 1;

      if (session.Role === 'agronomist') { clauses.push(`AgronomistID = $${idx++}`); values.push(session.UserID); }
      else if (session.Role === 'manager' && session.RegionID) { clauses.push(`RegionID = $${idx++}`); values.push(session.RegionID); }

      if (params.week) { clauses.push(`WeekNumber = $${idx++}`); values.push(params.week); }
      if (params.year) { clauses.push(`WeekYear = $${idx++}`); values.push(params.year); }
      if (params.type) { clauses.push(`ActivityType = $${idx++}`); values.push(params.type); }
      if (params.agronomistId) { clauses.push(`AgronomistID = $${idx++}`); values.push(params.agronomistId); }

      const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      const result = await query(`SELECT * FROM Activities ${where} ORDER BY ActivityDate DESC`, values);
      return jsonResponse(200, { activities: result.rows });
    }

    if (event.httpMethod === 'POST') {
      const a = JSON.parse(event.body || '{}');
      if (!a.ActivityID) return jsonResponse(400, { error: 'ActivityID is required.' });

      const result = await query(
        `INSERT INTO Activities (
           ActivityID, ReportID, AgronomistID, RegionID, ActivityType, ActivityDate, WeekNumber, WeekYear,
           Location, Latitude, Longitude, GPSAccuracy, GPSCapturedAt, Description, Findings, Recommendation,
           ActionRequired, ResponsiblePerson, FollowUpDate, Priority, Status, ClientLocalID
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)
         ON CONFLICT (ActivityID) DO UPDATE SET
           ReportID = EXCLUDED.ReportID, Location = EXCLUDED.Location, Latitude = EXCLUDED.Latitude,
           Longitude = EXCLUDED.Longitude, GPSAccuracy = EXCLUDED.GPSAccuracy, GPSCapturedAt = EXCLUDED.GPSCapturedAt,
           Description = EXCLUDED.Description, Findings = EXCLUDED.Findings, Recommendation = EXCLUDED.Recommendation,
           ActionRequired = EXCLUDED.ActionRequired, ResponsiblePerson = EXCLUDED.ResponsiblePerson,
           FollowUpDate = EXCLUDED.FollowUpDate, Priority = EXCLUDED.Priority, Status = EXCLUDED.Status,
           UpdatedAt = now()
         RETURNING *`,
        [
          a.ActivityID, a.ReportID || null, a.AgronomistID || session.UserID, a.RegionID || session.RegionID,
          a.ActivityType, a.ActivityDate, a.WeekNumber, a.WeekYear, a.Location || null,
          a.Latitude || null, a.Longitude || null, a.GPSAccuracy || null, a.GPSCapturedAt || null,
          a.Description || null, a.Findings || null, a.Recommendation || null, a.ActionRequired || null,
          a.ResponsiblePerson || null, a.FollowUpDate || null, a.Priority || 'medium', a.Status || 'completed',
          a.ClientLocalID || a.ActivityID,
        ]
      );
      return jsonResponse(200, { activity: result.rows[0] });
    }

    return jsonResponse(405, { error: 'Method not allowed' });
  } catch (e) {
    if (e.notConfigured) return notConfiguredResponse();
    console.error('activities error', e);
    return jsonResponse(500, { error: 'Activity request failed.' });
  }
};
