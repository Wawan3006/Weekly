// ============================================================================
// activityForm.js — Activity Type picker (Section 5) + generic form used for
// activity types that don't have a dedicated deep form (Internal Meeting,
// Field Inspection, Crop Monitoring, Certification Activity, Sustainability
// Activity, Other). Farmer Visit / Farmer Training / Supplier Visit /
// Farm-Plot Visit route to their dedicated forms.
// ============================================================================
import { toast, toDateInputValue, ACTIVITY_TYPE_LABELS, ACTIVITY_TYPE_ICONS } from '../utils/utils.js';
import { createGpsCapture } from './gpsCapture.js';
import { createPhotoCapture } from './photoCapture.js';
import { saveActivity } from '../services/activityStore.js';
import { renderFarmerVisitForm } from './farmerVisitForm.js';
import { renderFarmPlotForm } from './farmPlotForm.js';
import { renderTrainingForm } from './trainingForm.js';
import { renderSupplierVisitForm } from './supplierVisitForm.js';

const DEDICATED_FORMS = {
  farmer_visit: renderFarmerVisitForm,
  farm_plot_visit: renderFarmPlotForm,
  farmer_training: renderTrainingForm,
  supplier_visit: renderSupplierVisitForm,
};

const GENERIC_TYPES = ['internal_meeting', 'field_inspection', 'crop_monitoring', 'certification_activity', 'sustainability_activity', 'other'];
const GPS_REQUIRED_TYPES = new Set(['field_inspection', 'crop_monitoring', 'certification_activity']);

export function renderActivityTypePicker(container, { onPick }) {
  const allTypes = [...Object.keys(DEDICATED_FORMS), ...GENERIC_TYPES];
  container.innerHTML = `
    <div class="card">
      <h3>Select Activity Type</h3>
      <div class="action-grid">
        ${allTypes.map((type) => `
          <button type="button" class="action-btn" data-type="${type}">
            <span class="action-icon">${ACTIVITY_TYPE_ICONS[type] || '📌'}</span>
            ${ACTIVITY_TYPE_LABELS[type] || type}
          </button>`).join('')}
      </div>
    </div>`;
  container.querySelectorAll('[data-type]').forEach((btn) => {
    btn.addEventListener('click', () => onPick(btn.getAttribute('data-type')));
  });
}

export async function renderActivityFormFor(type, container, ctx) {
  if (DEDICATED_FORMS[type]) {
    return DEDICATED_FORMS[type](container, ctx);
  }
  return renderGenericActivityForm(type, container, ctx);
}

async function renderGenericActivityForm(type, container, { week, onSaved }) {
  const requiresGps = GPS_REQUIRED_TYPES.has(type);
  const gps = createGpsCapture(null, requiresGps);
  const photoCap = createPhotoCapture([], 'Other');

  container.innerHTML = `
    <form id="genericActivityForm">
      <fieldset>
        <legend>${ACTIVITY_TYPE_ICONS[type] || '📌'} ${ACTIVITY_TYPE_LABELS[type] || type}</legend>
        <div class="form-row cols-2">
          <div class="form-group"><label>Date *</label><input type="date" name="ActivityDate" required value="${toDateInputValue(new Date())}" /></div>
          <div class="form-group"><label>Location</label><input type="text" name="Location" /></div>
        </div>
        <div class="form-group"><label>GPS Coordinates ${requiresGps ? '*' : '(optional)'}</label><div id="gpsSlot"></div></div>
        <div class="form-group"><label>Description</label><textarea name="Description"></textarea></div>
        <div class="form-group"><label>Findings</label><textarea name="Findings"></textarea></div>
        <div class="form-group"><label>Photos</label><div id="photoSlot"></div></div>
      </fieldset>

      <fieldset>
        <legend>Follow-Up</legend>
        <div class="form-row cols-2">
          <div class="form-group"><label>Action Required</label><input type="text" name="ActionRequired" /></div>
          <div class="form-group"><label>Responsible Person</label><input type="text" name="ResponsiblePerson" /></div>
        </div>
        <div class="form-row cols-2">
          <div class="form-group"><label>Follow-up Date</label><input type="date" name="FollowUpDate" /></div>
          <div class="form-group"><label>Priority</label>
            <select name="Priority">
              <option value="low">Low</option><option value="medium" selected>Medium</option>
              <option value="high">High</option><option value="critical">Critical</option>
            </select>
          </div>
        </div>
      </fieldset>

      <div class="btn-row">
        <button type="submit" class="btn btn-primary btn-block">💾 Save Activity</button>
      </div>
    </form>
  `;

  const gpsSlot = container.querySelector('#gpsSlot');
  gpsSlot.innerHTML = gps.render();
  gps.bind(gpsSlot);

  const photoSlot = container.querySelector('#photoSlot');
  photoSlot.innerHTML = photoCap.render();
  photoCap.bind(photoSlot);

  const form = container.querySelector('#genericActivityForm');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const position = gps.getPosition();
    if (requiresGps && !position) { toast('Please capture GPS location before saving.', 'error'); return; }

    const fd = new FormData(form);
    const values = Object.fromEntries(fd.entries());

    const activity = {
      ActivityType: type,
      ActivityDate: values.ActivityDate,
      Location: values.Location,
      Latitude: position ? position.latitude : null,
      Longitude: position ? position.longitude : null,
      GPSAccuracy: position ? position.accuracy : null,
      GPSCapturedAt: position ? position.capturedAt : null,
      Description: values.Description,
      Findings: values.Findings,
      ActionRequired: values.ActionRequired,
      ResponsiblePerson: values.ResponsiblePerson,
      FollowUpDate: values.FollowUpDate || null,
      Priority: values.Priority,
      _week: week,
    };

    await saveActivity(activity, null, photoCap.getPhotos());
    toast('Activity saved.', 'success');
    if (onSaved) onSaved();
  });
}
