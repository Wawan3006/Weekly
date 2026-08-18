// ============================================================================
// reports.js — GET/POST /api/reports, GET /api/reports/:id
// Handles path-based routing manually since Netlify Functions map
// /api/reports/* -> this single function via netlify.toml's /api/* redirect.
// ============================================================================
const { query, jsonResponse, notConfiguredResponse } = require('./_db');
const { requireAuth } = require('./_auth');

exports.handler = async (event) => {
  let session;
  try { session = requireAuth(event); } catch (e) { return jsonResponse(e.statusCode || 401, { error: e.message }); }

  const pathParts = event.path.split('/').filter(Boolean);
  // e.g. ['.netlify','functions','reports', ':id']
  const idx = pathParts.indexOf('reports');
  const reportId = pathParts[idx + 1];

  try {
    if (event.httpMethod === 'GET' && !reportId) {
      const params = event.queryStringParameters || {};
      const clauses = [];
      const values = [];
      let i = 1;
      if (session.Role === 'agronomist') { clauses.push(`AgronomistID = $${i++}`); values.push(session.UserID); }
      else if (session.Role === 'manager' && session.RegionID) { clauses.push(`RegionID = $${i++}`); values.push(session.RegionID); }
      if (params.status) { clauses.push(`Status = $${i++}`); values.push(params.status); }
      const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      const result = await query(`SELECT * FROM WeeklyReports ${where} ORDER BY WeekYear DESC, WeekNumber DESC`, values);
      return jsonResponse(200, { reports: result.rows });
    }

    if (event.httpMethod === 'GET' && reportId) {
      const result = await query(`SELECT * FROM WeeklyReports WHERE ReportID = $1`, [reportId]);
      if (!result.rows[0]) return jsonResponse(404, { error: 'Report not found.' });
      return jsonResponse(200, { report: result.rows[0] });
    }

    if (event.httpMethod === 'POST' && !reportId) {
      const r = JSON.parse(event.body || '{}');
      if (!r.ReportID) return jsonResponse(400, { error: 'ReportID is required.' });
      const result = await query(
        `INSERT INTO WeeklyReports (
           ReportID, WeekNumber, WeekYear, StartDate, EndDate, AgronomistID, RegionID, Status,
           ExecutiveSummary, KeyIssues, NextWeekPlan
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         ON CONFLICT (ReportID) DO UPDATE SET
           Status = EXCLUDED.Status, ExecutiveSummary = EXCLUDED.ExecutiveSummary,
           KeyIssues = EXCLUDED.KeyIssues, NextWeekPlan = EXCLUDED.NextWeekPlan, UpdatedAt = now()
         RETURNING *`,
        [
          r.ReportID, r.WeekNumber, r.WeekYear, r.StartDate, r.EndDate, r.AgronomistID || session.UserID,
          r.RegionID || session.RegionID, r.Status || 'draft', r.ExecutiveSummary || null,
          r.KeyIssues || null, r.NextWeekPlan || null,
        ]
      );
      return jsonResponse(200, { report: result.rows[0] });
    }

    if (event.httpMethod === 'POST' && reportId && event.path.endsWith('/submit')) {
      const result = await query(
        `UPDATE WeeklyReports SET Status = 'submitted', SubmittedDate = now(), UpdatedAt = now() WHERE ReportID = $1 RETURNING *`,
        [reportId]
      );
      return jsonResponse(200, { report: result.rows[0] });
    }

    if (event.httpMethod === 'POST' && reportId && event.path.endsWith('/review')) {
      if (!['manager', 'admin'].includes(session.Role)) return jsonResponse(403, { error: 'Only managers/admins can review reports.' });
      const { decision, comment } = JSON.parse(event.body || '{}');
      const status = decision === 'approve' ? 'approved' : 'returned_for_revision';
      const dateCol = decision === 'approve' ? 'ApprovedDate' : 'ReturnedDate';
      const result = await query(
        `UPDATE WeeklyReports SET Status = $1, ${dateCol} = now(), ManagerComments = $2, ReviewedBy = $3, UpdatedAt = now() WHERE ReportID = $4 RETURNING *`,
        [status, comment || null, session.UserID, reportId]
      );
      return jsonResponse(200, { report: result.rows[0] });
    }

    return jsonResponse(405, { error: 'Method not allowed' });
  } catch (e) {
    if (e.notConfigured) return notConfiguredResponse();
    console.error('reports error', e);
    return jsonResponse(500, { error: 'Report request failed.' });
  }
};
