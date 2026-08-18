// ============================================================================
// adminPage.js — Administrator settings (Section 2 Administrator, Section 17
// AppConfig/EmailRecipients). Local-first: saved to DB.meta + queued for the
// server admin/config endpoint.
// ============================================================================
import { DB } from '../services/db.js';
import { toast } from '../utils/utils.js';
import { REGIONS, CROPS, PROGRAMS } from '../data-seed.js';

export async function renderAdminPage(container) {
  const config = (await DB.getMeta('appConfig')) || {
    emailRecipients: { to: 'manager1@example.com', cc: 'sustainability@example.com, regional@example.com' },
    reportWeekStartDay: 'monday',
  };

  container.innerHTML = `
    <div class="section-title">Email Recipients</div>
    <div class="card">
      <form id="emailForm">
        <div class="form-group"><label>To (Agronomist Manager)</label><input type="text" name="to" value="${config.emailRecipients.to}" /></div>
        <div class="form-group"><label>CC (comma-separated: Sustainability Manager, Regional Manager, etc.)</label><input type="text" name="cc" value="${config.emailRecipients.cc}" /></div>
        <button type="submit" class="btn btn-primary btn-sm">Save Email Recipients</button>
      </form>
    </div>

    <div class="section-title">Regions</div>
    <div class="card"><table><thead><tr><th>Region</th><th>Province</th></tr></thead><tbody>
      ${REGIONS.map((r) => `<tr><td>${r.RegionName}</td><td>${r.Province}</td></tr>`).join('')}
    </tbody></table></div>

    <div class="section-title">Crops</div>
    <div class="card"><table><thead><tr><th>Crop</th></tr></thead><tbody>
      ${CROPS.map((c) => `<tr><td>${c.CropName}</td></tr>`).join('')}
    </tbody></table></div>

    <div class="section-title">Programs / Certifications</div>
    <div class="card"><table><thead><tr><th>Program</th><th>Type</th></tr></thead><tbody>
      ${PROGRAMS.map((p) => `<tr><td>${p.ProgramName}</td><td>${p.ProgramType}</td></tr>`).join('')}
    </tbody></table>
    <p class="muted mt-2">Countries, Regions, Crops, Programs and Activity Categories are stored as configurable reference data (see database/schema/schema.sql), not hard-coded — new entries can be added here or via the API without code changes.</p>
    </div>
  `;

  container.querySelector('#emailForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const newConfig = { ...config, emailRecipients: { to: fd.get('to'), cc: fd.get('cc') } };
    await DB.setMeta('appConfig', newConfig);
    toast('Email recipients saved.', 'success');
  });
}
