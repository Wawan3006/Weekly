// ============================================================================
// suppliers.js — GET/POST /api/suppliers (master data, Section 17 Suppliers).
// ============================================================================
const { query, jsonResponse, notConfiguredResponse } = require('./_db');
const { requireAuth } = require('./_auth');

exports.handler = async (event) => {
  try { requireAuth(event); } catch (e) { return jsonResponse(e.statusCode || 401, { error: e.message }); }

  try {
    if (event.httpMethod === 'GET') {
      const result = await query('SELECT * FROM Suppliers ORDER BY SupplierName');
      return jsonResponse(200, { suppliers: result.rows });
    }

    if (event.httpMethod === 'POST') {
      const s = JSON.parse(event.body || '{}');
      if (!s.SupplierID) return jsonResponse(400, { error: 'SupplierID is required.' });
      const result = await query(
        `INSERT INTO Suppliers (SupplierID, SupplierName, ContactPerson, Phone, Location)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (SupplierID) DO UPDATE SET
           SupplierName = EXCLUDED.SupplierName, ContactPerson = EXCLUDED.ContactPerson,
           Phone = EXCLUDED.Phone, Location = EXCLUDED.Location
         RETURNING *`,
        [s.SupplierID, s.SupplierName, s.ContactPerson || null, s.Phone || null, s.Location || null]
      );
      return jsonResponse(200, { supplier: result.rows[0] });
    }

    return jsonResponse(405, { error: 'Method not allowed' });
  } catch (e) {
    if (e.notConfigured) return notConfiguredResponse();
    console.error('suppliers error', e);
    return jsonResponse(500, { error: 'Supplier request failed.' });
  }
};
