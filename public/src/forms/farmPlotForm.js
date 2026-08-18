// ============================================================================
// farmPlotForm.js — dedicated Farm/Plot Visit form (Section 7).
// Automatically captures Latitude/Longitude/Accuracy/Date/Time as required.
// ============================================================================
import { toast, toDateInputValue, uid, nowIso } from '../utils/utils.js';
import { createGpsCapture } from './gpsCapture.js';
import { createPhotoCapture } from './photoCapture.js';
import { saveActivity } from '../services/activityStore.js';
import { DB } from '../services/db.js';
import { SEED_FARMERS } from '../data-seed.js';

const CONDITION_OPTIONS = ['Excellent', 'Good', 'Fair', 'Poor'];
const LEVEL_OPTIONS = ['None', 'Low', 'Medium', 'High'];

export async function renderFarmPlotForm(container, { week, onSaved }) {
  const farmers = (await DB.getAll('farmers')).length ? await DB.getAll('farmers') : SEED_FARMERS;
  const gps = createGpsCapture(null, true);
  const photoCap = createPhotoCapture([], 'Farm');

  container.innerHTML = `
    <form id="farmPlotForm">
      <fieldset>
        <legend>Plot &amp; Farmer</legend>
        <div class="form-row cols-2">
          <div class="form-group"><label>Farmer *</label>
            <select name="FarmerID" required>
              <option value="">Select farmer…</option>
              ${farmers.map((f) => `<option value="${f.FarmerID}">${f.FarmerName} (${f.Village || ''})</option>`).join('')}
            </select>
          </div>
          <div class="form-group"><label>Plot ID</label><input type="text" name="PlotCode" placeholder="auto-generated if blank" /></div>
        </div>
        <div class="form-row cols-2">
          <div class="form-group"><label>Plot Area (ha)</label><input type="number" step="0.01" name="Area" /></div>
          <div class="form-group"><label>Elevation (m)</label><input type="number" name="Elevation" /></div>
        </div>
        <div class="form-row cols-2">
          <div class="form-group"><label>Coffee Variety</label><input type="text" name="Variety" /></div>
          <div class="form-group"><label>Tree Age (years)</label><input type="number" name="TreeAge" /></div>
        </div>
      </fieldset>

      <fieldset>
        <legend>GPS &amp; Date/Time (auto-captured)</legend>
        <div id="gpsSlot"></div>
        <div class="form-group mt-2"><label>Date</label><input type="date" name="ActivityDate" value="${toDateInputValue(new Date())}" /></div>
      </fieldset>

      <fieldset>
        <legend>Tree &amp; Yield Data</legend>
        <div class="form-row cols-2">
          <div class="form-group"><label>Plant Density (trees/ha)</label><input type="number" name="PlantDensity" /></div>
          <div class="form-group"><label>Productive Trees</label><input type="number" name="ProductiveTrees" /></div>
        </div>
        <div class="form-row cols-2">
          <div class="form-group"><label>Non-Productive Trees</label><input type="number" name="NonProductiveTrees" /></div>
          <div class="form-group"><label>Estimated Yield (kg)</label><input type="number" step="0.1" name="YieldEstimate" /></div>
        </div>
      </fieldset>

      <fieldset>
        <legend>Crop &amp; Site Condition</legend>
        <div class="form-row cols-2">
          <div class="form-group"><label>Crop Condition</label><select name="CropCondition">${CONDITION_OPTIONS.map((o) => `<option>${o}</option>`).join('')}</select></div>
          <div class="form-group"><label>Cherry Development</label><input type="text" name="CherryDevelopment" /></div>
        </div>
        <div class="form-row cols-2">
          <div class="form-group"><label>Flowering %</label><input type="number" min="0" max="100" name="FloweringPct" /></div>
          <div class="form-group"><label>Fruit Set %</label><input type="number" min="0" max="100" name="FruitSetPct" /></div>
        </div>
        <div class="form-row cols-2">
          <div class="form-group"><label>Pest Level</label><select name="PestLevel">${LEVEL_OPTIONS.map((o) => `<option>${o}</option>`).join('')}</select></div>
          <div class="form-group"><label>Disease Level</label><select name="DiseaseLevel">${LEVEL_OPTIONS.map((o) => `<option>${o}</option>`).join('')}</select></div>
        </div>
        <div class="form-row cols-2">
          <div class="form-group"><label>Shade Condition</label><select name="ShadeCondition">${CONDITION_OPTIONS.map((o) => `<option>${o}</option>`).join('')}</select></div>
          <div class="form-group"><label>Soil Condition</label><select name="SoilCondition">${CONDITION_OPTIONS.map((o) => `<option>${o}</option>`).join('')}</select></div>
        </div>
        <div class="form-row cols-2">
          <div class="form-group"><label>Erosion Condition</label><select name="ErosionCondition">${LEVEL_OPTIONS.map((o) => `<option>${o}</option>`).join('')}</select></div>
          <div class="form-group"><label>Water Condition</label><select name="WaterCondition">${CONDITION_OPTIONS.map((o) => `<option>${o}</option>`).join('')}</select></div>
        </div>
        <div class="form-group"><label>Harvest Progress</label><input type="text" name="HarvestProgress" /></div>
      </fieldset>

      <fieldset>
        <legend>Photos &amp; Comments</legend>
        <div id="photoSlot"></div>
        <div class="form-group mt-4"><label>Agronomist Comments</label><textarea name="AgronomistComments"></textarea></div>
      </fieldset>

      <div class="btn-row">
        <button type="submit" class="btn btn-primary btn-block">💾 Save Farm/Plot Visit</button>
      </div>
    </form>
  `;

  const gpsSlot = container.querySelector('#gpsSlot');
  gpsSlot.innerHTML = gps.render();
  gps.bind(gpsSlot);

  const photoSlot = container.querySelector('#photoSlot');
  photoSlot.innerHTML = photoCap.render();
  photoCap.bind(photoSlot);

  const form = container.querySelector('#farmPlotForm');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const position = gps.getPosition();
    if (!position) { toast('Please capture GPS location before saving.', 'error'); return; }

    const fd = new FormData(form);
    const values = Object.fromEntries(fd.entries());
    const farmer = farmers.find((f) => f.FarmerID === values.FarmerID);

    const activity = {
      ActivityType: 'farm_plot_visit',
      ActivityDate: values.ActivityDate,
      Location: farmer ? `${farmer.Village || ''}, ${farmer.Regency || ''}` : '',
      Latitude: position.latitude, Longitude: position.longitude, GPSAccuracy: position.accuracy,
      GPSCapturedAt: position.capturedAt,
      Findings: values.AgronomistComments,
      _week: week,
    };

    const detail = {
      store: 'farmPlots', keyField: 'PlotID',
      data: {
        FarmerID: values.FarmerID,
        Area: parseFloat(values.Area) || null,
        Latitude: position.latitude, Longitude: position.longitude, GPSAccuracy: position.accuracy,
        Elevation: parseFloat(values.Elevation) || null,
        Variety: values.Variety, TreeAge: parseInt(values.TreeAge) || null,
        PlantDensity: parseInt(values.PlantDensity) || null,
        ProductiveTrees: parseInt(values.ProductiveTrees) || null,
        NonProductiveTrees: parseInt(values.NonProductiveTrees) || null,
        CropCondition: values.CropCondition, FloweringPct: parseFloat(values.FloweringPct) || null,
        FruitSetPct: parseFloat(values.FruitSetPct) || null, CherryDevelopment: values.CherryDevelopment,
        PestLevel: values.PestLevel, DiseaseLevel: values.DiseaseLevel, ShadeCondition: values.ShadeCondition,
        SoilCondition: values.SoilCondition, ErosionCondition: values.ErosionCondition,
        WaterCondition: values.WaterCondition, HarvestProgress: values.HarvestProgress,
        YieldEstimate: parseFloat(values.YieldEstimate) || null,
        AgronomistComments: values.AgronomistComments,
        CapturedDate: values.ActivityDate, CapturedTime: nowIso(),
      },
    };

    await saveActivity(activity, detail, photoCap.getPhotos());
    toast('Farm/plot visit saved.', 'success');
    if (onSaved) onSaved();
  });
}
