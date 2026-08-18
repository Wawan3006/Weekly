// ============================================================================
// bootstrap.js — GET /api/bootstrap
// Returns reference/config data the app needs after login: regions, crops,
// crop years, programs, activity categories, email recipients (redacted to
// non-sensitive fields), users directory (for manager/admin views).
// ============================================================================
const { query, jsonResponse, notConfiguredResponse } = require('./_db');
const { requireAuth } = require('./_auth');

exports.handler = async (event) => {
  if (event.httpMethod !== 'GET') return jsonResponse(405, { error: 'Method not allowed' });
  let session;
  try { session = requireAuth(event); } catch (e) { return jsonResponse(e.statusCode || 401, { error: e.message }); }

  try {
    const [regions, crops, cropYears, programs, categories, users] = await Promise.all([
      query('SELECT * FROM Regions WHERE Active = TRUE ORDER BY RegionName'),
      query('SELECT * FROM Crops WHERE Active = TRUE ORDER BY CropName'),
      query('SELECT * FROM CropYears WHERE Active = TRUE ORDER BY StartDate DESC'),
      query('SELECT * FROM Programs WHERE Active = TRUE ORDER BY ProgramName'),
      query('SELECT * FROM ActivityCategories WHERE Active = TRUE ORDER BY SortOrder'),
      session.Role === 'agronomist'
        ? query('SELECT UserID, Name, Role, RegionID FROM Users WHERE UserID = $1', [session.UserID])
        : query('SELECT UserID, Name, Role, RegionID FROM Users WHERE Active = TRUE ORDER BY Name'),
    ]);

    return jsonResponse(200, {
      regions: regions.rows, crops: crops.rows, cropYears: cropYears.rows,
      programs: programs.rows, categories: categories.rows, users: users.rows,
    });
  } catch (e) {
    if (e.notConfigured) return notConfiguredResponse();
    console.error('bootstrap error', e);
    return jsonResponse(500, { error: 'Failed to load bootstrap data.' });
  }
};
