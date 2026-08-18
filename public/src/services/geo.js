// ============================================================================
// geo.js — GPS capture helper.
// navigator.geolocation works fully offline (no data connection required to
// get a GPS fix; it degrades to network/cell-tower positioning only when GPS
// itself is unavailable, which the browser handles transparently).
// ============================================================================

export function getCurrentPosition(opts = {}) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported on this device/browser.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({
        latitude: +pos.coords.latitude.toFixed(6),
        longitude: +pos.coords.longitude.toFixed(6),
        accuracy: pos.coords.accuracy ? +pos.coords.accuracy.toFixed(1) : null,
        capturedAt: new Date().toISOString(),
      }),
      (err) => reject(err),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000, ...opts }
    );
  });
}

export function formatCoords(lat, lon) {
  if (lat === null || lat === undefined || lon === null || lon === undefined) return '—';
  return `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
}

export function mapsLink(lat, lon) {
  return `https://www.google.com/maps?q=${lat},${lon}`;
}
