// ============================================================================
// farmerVisitForm.js — dedicated Farmer Visit form (Section 6).
// ============================================================================
import { el, toast, toDateInputValue, uid } from '../utils/utils.js';
import { createGpsCapture } from './gpsCapture.js';
import { createPhotoCapture } from './photoCapture.js';
import { saveActivity } from '../services/activityStore.js';
import { DB } from '../services/db.js';
import { SEED_FARMERS } from '../data-seed.js';

const CONDITION_OPTIONS = ['Excellent', 'Good', 'Fair', 'Poor'];
const YES_NO = ['Yes', 'No', 'Not Observed'];

export async function renderFarmerVisitForm(container, { week, onSaved }) {
  const farmers = (await DB.getAll('farmers')).length ? await DB.getAll('farmers') : SEED_FARMERS;
  const gps = createGpsCapture(null, true);
  const photoCap = createPhotoCapture([], 'Farmer Visit');

  container.innerHTML = `
    <form id="farmerVisitForm">
      <fieldset>
        <legend>Farmer Information</legend>
        <div class="form-group">
          <label>Select Existing Farmer</label>
          <select name="farmerSelect">
            <option value="">— New Farmer —</option>
            ${farmers.map((f) => `<option value="${f.FarmerID}">${f.FarmerName} (${f.Village || ''})</option>`).join('')}
          </select>
        </div>
        <div class="form-row cols-2">
          <div class="form-group"><label>Farmer ID</label><input type="text" name="FarmerCode" /></div>
          <div class="form-group"><label>Farmer Name *</label><input type="text" name="FarmerName" required /></div>
        </div>
        <div class="form-row cols-2">
          <div class="form-group"><label>Phone Number</label><input type="tel" name="Phone" /></div>
          <div class="form-group"><label>Farmer Group</label><input type="text" name="FarmerGroup" /></div>
        </div>
        <div class="form-row cols-3">
          <div class="form-group"><label>Village</label><input type="text" name="Village" /></div>
          <div class="form-group"><label>District</label><input type="text" name="District" /></div>
          <div class="form-group"><label>Regency</label><input type="text" name="Regency" /></div>
        </div>
        <div class="form-row cols-3">
          <div class="form-group"><label>Province</label><input type="text" name="Province" /></div>
          <div class="form-group"><label>Farm Area (ha)</label><input type="number" step="0.01" name="FarmArea" /></div>
          <div class="form-group"><label>Coffee Type</label><input type="text" name="CoffeeType" placeholder="Arabica / Robusta" /></div>
        </div>
        <div class="form-group"><label>Variety</label><input type="text" name="Variety" /></div>
      </fieldset>

      <fieldset>
        <legend>Visit Information</legend>
        <div class="form-row cols-2">
          <div class="form-group"><label>Visit Date *</label><input type="date" name="ActivityDate" required value="${toDateInputValue(new Date())}" /></div>
          <div class="form-group"><label>Visit Purpose</label><input type="text" name="VisitPurpose" /></div>
        </div>
        <div class="form-group"><label>GPS Coordinates *</label><div id="gpsSlot"></div></div>
        <div class="form-group"><label>Photos</label><div id="photoSlot"></div></div>
      </fieldset>

      <fieldset>
        <legend>Farm Observation</legend>
        <div class="form-row cols-2">
          <div class="form-group"><label>Crop Condition</label><select name="CropCondition">${CONDITION_OPTIONS.map((o) => `<option>${o}</option>`).join('')}</select></div>
          <div class="form-group"><label>Harvest Condition</label><select name="HarvestCondition">${CONDITION_OPTIONS.map((o) => `<option>${o}</option>`).join('')}</select></div>
        </div>
        <div class="form-row cols-2">
          <div class="form-group"><label>Flowering</label><select name="Flowering">${YES_NO.map((o) => `<option>${o}</option>`).join('')}</select></div>
          <div class="form-group"><label>Fruit Set</label><select name="FruitSet">${YES_NO.map((o) => `<option>${o}</option>`).join('')}</select></div>
        </div>
        <div class="form-group"><label>Cherry Development</label><input type="text" name="CherryDevelopment" /></div>
        <div class="form-row cols-2">
          <div class="form-group"><label>Pest Observation</label><textarea name="PestObservation"></textarea></div>
          <div class="form-group"><label>Disease Observation</label><textarea name="DiseaseObservation"></textarea></div>
        </div>
        <div class="form-row cols-2">
          <div class="form-group"><label>Fertilizer Application</label><input type="text" name="Fertilizer" /></div>
          <div class="form-group"><label>Pesticide Application</label><input type="text" name="Pesticide" /></div>
        </div>
        <div class="form-row cols-2">
          <div class="form-group"><label>Weed Management</label><input type="text" name="WeedManagement" /></div>
          <div class="form-group"><label>Shade Management</label><input type="text" name="ShadeManagement" /></div>
        </div>
        <div class="form-row cols-2">
          <div class="form-group"><label>Soil Condition</label><select name="SoilCondition">${CONDITION_OPTIONS.map((o) => `<option>${o}</option>`).join('')}</select></div>
          <div class="form-group"><label>Water Availability</label><select name="WaterCondition">${CONDITION_OPTIONS.map((o) => `<option>${o}</option>`).join('')}</select></div>
        </div>
        <div class="form-group"><label>Farm Maintenance</label><input type="text" name="FarmMaintenance" /></div>
      </fieldset>

      <fieldset>
        <legend>Findings &amp; Recommendation</legend>
        <div class="form-group"><label>Key Findings</label><textarea name="Findings" placeholder="Key Findings"></textarea></div>
        <div class="form-group"><label>Agronomist Recommendation</label><textarea name="Recommendation" placeholder="Agronomist Recommendation"></textarea></div>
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
        <button type="submit" class="btn btn-primary btn-block">💾 Save Farmer Visit</button>
      </div>
    </form>
  `;

  const gpsSlot = container.querySelector('#gpsSlot');
  gpsSlot.innerHTML = gps.render();
  gps.bind(gpsSlot);

  const photoSlot = container.querySelector('#photoSlot');
  photoSlot.innerHTML = photoCap.render();
  photoCap.bind(photoSlot);

  const form = container.querySelector('#farmerVisitForm');
  const farmerSelect = form.querySelector('[name="farmerSelect"]');
  farmerSelect.addEventListener('change', () => {
    const f = farmers.find((x) => x.FarmerID === farmerSelect.value);
    if (!f) return;
    ['FarmerCode', 'FarmerName', 'Phone', 'Village', 'District', 'Regency', 'Province', 'FarmerGroup', 'FarmArea', 'CoffeeType', 'Variety'].forEach((k) => {
      const input = form.querySelector(`[name="${k}"]`);
      if (input && f[k] !== undefined) input.value = f[k];
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const position = gps.getPosition();
    if (!position) { toast('Please capture GPS location before saving.', 'error'); return; }

    const fd = new FormData(form);
    const values = Object.fromEntries(fd.entries());
    const farmerId = farmerSelect.value || uid('F');

    const farmerRecord = {
      FarmerID: farmerId, FarmerCode: values.FarmerCode, FarmerName: values.FarmerName,
      Phone: values.Phone, Village: values.Village, District: values.District,
      Regency: values.Regency, Province: values.Province, FarmerGroup: values.FarmerGroup,
      FarmArea: parseFloat(values.FarmArea) || null, CoffeeType: values.CoffeeType, Variety: values.Variety,
    };
    await DB.put('farmers', farmerRecord);

    const activity = {
      ActivityType: 'farmer_visit',
      ActivityDate: values.ActivityDate,
      Location: [values.Village, values.Regency].filter(Boolean).join(', '),
      Latitude: position.latitude, Longitude: position.longitude, GPSAccuracy: position.accuracy,
      GPSCapturedAt: position.capturedAt,
      Description: values.VisitPurpose,
      Findings: values.Findings,
      Recommendation: values.Recommendation,
      ActionRequired: values.ActionRequired,
      ResponsiblePerson: values.ResponsiblePerson,
      FollowUpDate: values.FollowUpDate || null,
      Priority: values.Priority,
      _week: week,
    };

    const detail = {
      store: 'farmerVisits', keyField: 'VisitID',
      data: {
        FarmerID: farmerId, VisitPurpose: values.VisitPurpose, CropCondition: values.CropCondition,
        Flowering: values.Flowering, FruitSet: values.FruitSet, CherryDevelopment: values.CherryDevelopment,
        HarvestCondition: values.HarvestCondition, PestObservation: values.PestObservation,
        DiseaseObservation: values.DiseaseObservation, Fertilizer: values.Fertilizer, Pesticide: values.Pesticide,
        WeedManagement: values.WeedManagement, ShadeManagement: values.ShadeManagement,
        SoilCondition: values.SoilCondition, WaterCondition: values.WaterCondition,
        FarmMaintenance: values.FarmMaintenance,
      },
    };

    await saveActivity(activity, detail, photoCap.getPhotos());
    toast('Farmer visit saved.', 'success');
    if (onSaved) onSaved();
  });
}
