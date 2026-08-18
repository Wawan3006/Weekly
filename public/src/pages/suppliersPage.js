// ============================================================================
// suppliersPage.js — Supplier database browser (Section 17 Suppliers).
// ============================================================================
import { DB } from '../services/db.js';
import { SEED_SUPPLIERS } from '../data-seed.js';
import { emptyState } from '../components/ui.js';
import { escapeHtml } from '../utils/utils.js';

export async function renderSuppliersPage(container) {
  let suppliers = await DB.getAll('suppliers');
  if (!suppliers.length) { suppliers = SEED_SUPPLIERS; await Promise.all(suppliers.map((s) => DB.put('suppliers', s))); }

  container.innerHTML = `
    <div class="card">
      ${suppliers.length ? suppliers.map((s) => `
        <div class="list-item">
          <div style="font-size:1.4rem;">🚚</div>
          <div class="li-main">
            <div class="li-title">${escapeHtml(s.SupplierName)}</div>
            <div class="li-sub">${escapeHtml(s.ContactPerson || '')} · ${escapeHtml(s.Location || '')}</div>
          </div>
        </div>`).join('') : emptyState('🚚', 'No suppliers found.')}
    </div>
  `;
}
