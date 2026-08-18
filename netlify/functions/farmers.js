// ============================================================================
// farmers.js — GET/POST /api/farmers (master data, Section 17 Farmers).
// ============================================================================
const { query, jsonResponse, notConfiguredResponse } = require('./_db');
const { requireAuth } = require('./_auth');

exports.handler = async (event) => {
  try { requireAuth(event); } catch (e) { return jsonResponse(e.statusCode || 401, { error: e.message }); }

  try {
    if (event.httpMethod === 'GET') {
      const result = await query('SELECT * FROM Farmers ORDER BY FarmerName');
      return jsonResponse(200, { farmers: result.rows });
    }

    if (event.httpMethod === 'POST') {
      const f = JSON.parse(event.body || '{}');
      if (!f.FarmerID) return jsonResponse(400, { error: 'FarmerID is required.' });
      const result = await query(
        `INSERT INTO Farmers (
           FarmerID, FarmerCode, FarmerName, Phone, Village, District, Regency, Province,
           FarmerGroup, FarmArea, CoffeeType, Variety
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         ON CONFLICT (FarmerID) DO UPDATE SET
           FarmerCode = EXCLUDED.FarmerCode, FarmerName = EXCLUDED.FarmerName, Phone = EXCLUDED.Phone,
           Village = EXCLUDED.Village, District = EXCLUDED.District, Regency = EXCLUDED.Regency,
           Province = EXCLUDED.Province, FarmerGroup = EXCLUDED.FarmerGroup, FarmArea = EXCLUDED.FarmArea,
           CoffeeType = EXCLUDED.CoffeeType, Variety = EXCLUDED.Variety, UpdatedAt = now()
         RETURNING *`,
        [f.FarmerID, f.FarmerCode || null, f.FarmerName, f.Phone || null, f.Village || null, f.District || null,
         f.Regency || null, f.Province || null, f.FarmerGroup || null, f.FarmArea || null, f.CoffeeType || null, f.Variety || null]
      );
      return jsonResponse(200, { farmer: result.rows[0] });
    }

    return jsonResponse(405, { error: 'Method not allowed' });
  } catch (e) {
    if (e.notConfigured) return notConfiguredResponse();
    console.error('farmers error', e);
    return jsonResponse(500, { error: 'Farmer request failed.' });
  }
};
