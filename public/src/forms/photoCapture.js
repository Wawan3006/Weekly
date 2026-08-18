// ============================================================================
// photoCapture.js — reusable photo capture/upload widget (Section 11).
// Renders a "Take Photo" (camera capture) + "Upload Photo" control plus a
// thumbnail grid with delete/preview and per-photo category tagging.
// Photos are compressed client-side and kept as an in-memory array the
// calling form owns; the form is responsible for persisting them alongside
// the activity when saved.
// ============================================================================
import { compressImageFile } from '../utils/imageUtils.js';
import { uid, escapeHtml, PHOTO_CATEGORIES } from '../utils/utils.js';
import { toast } from '../utils/utils.js';

export function createPhotoCapture(initialPhotos = [], defaultCategory = 'Other') {
  let photos = [...initialPhotos]; // { id, dataUrl, category, capturedAt }

  function render() {
    const grid = photos.map((p) => `
      <div class="photo-thumb" data-id="${p.id}">
        <img src="${p.dataUrl}" alt="photo" />
        <div class="photo-cat">${escapeHtml(p.category)}</div>
        <button type="button" class="photo-del" data-del="${p.id}">✕</button>
      </div>`).join('');

    return `
      <div class="photo-capture">
        <div class="btn-row">
          <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
            📷 Take Photo
            <input type="file" accept="image/*" capture="environment" class="pc-input" data-mode="camera" style="display:none;" />
          </label>
          <label class="btn btn-outline btn-sm" style="cursor:pointer;">
            🖼️ Upload Photo
            <input type="file" accept="image/*" multiple class="pc-input" data-mode="upload" style="display:none;" />
          </label>
        </div>
        <div class="photo-grid">${grid}</div>
      </div>`;
  }

  function getPhotos() { return photos; }

  function bind(container) {
    container.querySelectorAll('.pc-input').forEach((input) => {
      input.addEventListener('change', async (e) => {
        const files = Array.from(e.target.files || []);
        for (const file of files) {
          try {
            const { dataUrl } = await compressImageFile(file);
            photos.push({ id: uid('PHOTO'), dataUrl, category: defaultCategory, capturedAt: new Date().toISOString() });
          } catch (err) {
            toast('Could not process photo: ' + err.message, 'error');
          }
        }
        rerenderInPlace(container);
      });
    });

    container.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-del');
        photos = photos.filter((p) => p.id !== id);
        rerenderInPlace(container);
      });
    });
  }

  function rerenderInPlace(container) {
    container.innerHTML = render();
    bind(container);
  }

  return { render, bind, getPhotos, setPhotos: (p) => { photos = p; } };
}

export function categorySelectHtml(name, selected = 'Other') {
  return `<select name="${name}">${PHOTO_CATEGORIES.map((c) => `<option value="${c}" ${c === selected ? 'selected' : ''}>${c}</option>`).join('')}</select>`;
}
