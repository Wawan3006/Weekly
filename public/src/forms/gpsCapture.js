// ============================================================================
// gpsCapture.js — reusable "Capture Current Location" widget (Section 10).
// Shows GPS Captured ✓ + coordinates once successful; supports recapture.
// ============================================================================
import { getCurrentPosition, formatCoords } from '../services/geo.js';
import { toast } from '../utils/utils.js';

export function createGpsCapture(initial = null, required = true) {
  let position = initial; // { latitude, longitude, accuracy, capturedAt }

  function render() {
    if (position) {
      return `
        <div class="gps-box">
          <div class="gps-captured">GPS Captured ✓</div>
          <div class="gps-coords">${formatCoords(position.latitude, position.longitude)} (±${position.accuracy || '?'}m)</div>
          <button type="button" class="btn btn-outline btn-sm mt-2 gps-recapture">Recapture Location</button>
        </div>`;
    }
    return `
      <div class="gps-box">
        <div class="muted">${required ? 'GPS location is required for this activity.' : 'GPS location (optional).'}</div>
        <button type="button" class="btn btn-primary btn-sm mt-2 gps-capture-btn">📍 Capture Current Location</button>
      </div>`;
  }

  function bind(container, onChange) {
    const btn = container.querySelector('.gps-capture-btn') || container.querySelector('.gps-recapture');
    if (!btn) return;
    btn.addEventListener('click', async () => {
      btn.textContent = 'Capturing…';
      btn.disabled = true;
      try {
        position = await getCurrentPosition();
        toast('GPS location captured.', 'success');
      } catch (e) {
        toast('Could not capture GPS: ' + e.message, 'error');
      }
      container.innerHTML = render();
      bind(container, onChange);
      if (onChange) onChange(position);
    });
  }

  return { render, bind, getPosition: () => position, setPosition: (p) => { position = p; } };
}
