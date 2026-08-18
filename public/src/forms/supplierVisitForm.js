// ============================================================================
// supplierVisitForm.js — dedicated Supplier Visit form (Section 9).
// ============================================================================
import { toast, toDateInputValue, uid } from '../utils/utils.js';
import { createGpsCapture } from './gpsCapture.js';
import { createPhotoCapture } from './photoCapture.js';
import { saveActivity } from '../services/activityStore.js';
import { DB } from '../services/db.js';
import { SEED_SUPPLIERS } from '../data-seed.js';

export async function renderSupplierVisitForm(container, { week, onSaved }) {
  const suppliers = (await DB.getAll('suppliers')).length ? await DB.getAll('suppliers') : SEED_SUPPLIERS;
  const gps = createGpsCapture(null, true);
  const photoCap = createPhotoCapture([], 'Supplier');

  container.innerHTML = `
    <form id="supplierVisitForm">
      <fieldset>
        <legend>Supplier</legend>
        <div class="form-group">
          <label>Select Existing Supplier</label>
          <select name="supplierSelect">
            <option value="">— New Supplier —</option>
            ${suppliers.map((s) => `<option value="${s.SupplierID}">${s.SupplierName}</option>`).join('')}
          </select>
        </div>
        <div class="form-row cols-2">
          <div class="form-group"><label>Supplier Name *</label><input type="text" name="SupplierName" required /></div>
          <div class="form-group"><label>Contact Person</label><input type="text" name="ContactPerson" /></div>
        </div>
        <div class="form-group"><label>Location</label><input type="text" name="Location" /></div>
      </fieldset>

      <fieldset>
        <legend>Visit Information</legend>
        <div class="form-row cols-2">
          <div class="form-group"><label>Visit Date *</label><input type="date" name="ActivityDate" required value="${toDateInputValue(new Date())}" /></div>
          <div class="form-group"><label>Purpose of Visit</label><input type="text" name="Purpose" /></div>
        </div>
        <div class="form-group"><label>GPS Coordinates *</label><div id="gpsSlot"></div></div>
      </fieldset>

      <fieldset>
        <legend>Supply &amp; Quality</legend>
        <div class="form-group"><label>Product/Material Discussed</label><input type="text" name="ProductDiscussed" /></div>
        <div class="form-row cols-2">
          <div class="form-group"><label>Supply Condition</label><input type="text" name="SupplyCondition" /></div>
          <div class="form-group"><label>Availability</label><input type="text" name="Availability" /></div>
        </div>
        <div class="form-group"><label>Price Information</label><input type="text" name="PriceInformation" /></div>
        <div class="form-group"><label>Quality Observations</label><textarea name="QualityObservations"></textarea></div>
        <div class="form-group"><label>Issues Identified</label><textarea name="IssuesIdentified"></textarea></div>
      </fieldset>

      <fieldset>
        <legend>Follow-Up</legend>
        <div class="form-row cols-2">
          <div class="form-group"><label>Action Required</label><input type="text" name="ActionRequired" /></div>
          <div class="form-group"><label>Follow-up Date</label><input type="date" name="FollowUpDate" /></div>
        </div>
      </fieldset>

      <fieldset>
        <legend>Photos &amp; Comments</legend>
        <div id="photoSlot"></div>
        <div class="form-group mt-4"><label>Agronomist Comments</label><textarea name="AgronomistComments"></textarea></div>
      </fieldset>

      <div class="btn-row">
        <button type="submit" class="btn btn-primary btn-block">💾 Save Supplier Visit</button>
      </div>
    </form>
  `;

  const gpsSlot = container.querySelector('#gpsSlot');
  gpsSlot.innerHTML = gps.render();
  gps.bind(gpsSlot);

  const photoSlot = container.querySelector('#photoSlot');
  photoSlot.innerHTML = photoCap.render();
  photoCap.bind(photoSlot);

  const form = container.querySelector('#supplierVisitForm');
  const supplierSelect = form.querySelector('[name="supplierSelect"]');
  supplierSelect.addEventListener('change', () => {
    const s = suppliers.find((x) => x.SupplierID === supplierSelect.value);
    if (!s) return;
    ['SupplierName', 'ContactPerson', 'Location'].forEach((k) => {
      const input = form.querySelector(`[name="${k}"]`);
      if (input && s[k] !== undefined) input.value = s[k];
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const position = gps.getPosition();
    if (!position) { toast('Please capture GPS location before saving.', 'error'); return; }

    const fd = new FormData(form);
    const values = Object.fromEntries(fd.entries());
    const supplierId = supplierSelect.value || uid('SUP');

    await DB.put('suppliers', {
      SupplierID: supplierId, SupplierName: values.SupplierName,
      ContactPerson: values.ContactPerson, Location: values.Location,
    });

    const activity = {
      ActivityType: 'supplier_visit',
      ActivityDate: values.ActivityDate,
      Location: values.Location,
      Latitude: position.latitude, Longitude: position.longitude, GPSAccuracy: position.accuracy,
      GPSCapturedAt: position.capturedAt,
      Description: values.Purpose,
      Findings: values.QualityObservations,
      ActionRequired: values.ActionRequired,
      FollowUpDate: values.FollowUpDate || null,
      _week: week,
    };

    const detail = {
      store: 'supplierVisits', keyField: 'SupplierVisitID',
      data: {
        SupplierID: supplierId, ContactPerson: values.ContactPerson, Purpose: values.Purpose,
        ProductDiscussed: values.ProductDiscussed, SupplyCondition: values.SupplyCondition,
        Availability: values.Availability, PriceInformation: values.PriceInformation,
        QualityObservations: values.QualityObservations, IssuesIdentified: values.IssuesIdentified,
        ActionRequired: values.ActionRequired, FollowUpDate: values.FollowUpDate || null,
        AgronomistComments: values.AgronomistComments,
      },
    };

    await saveActivity(activity, detail, photoCap.getPhotos());
    toast('Supplier visit saved.', 'success');
    if (onSaved) onSaved();
  });
}
