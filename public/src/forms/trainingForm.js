// ============================================================================
// trainingForm.js — dedicated Farmer Training report (Section 8).
// Includes multi-topic selection, dynamic attendance table (Add Participant),
// attendance-sheet upload, and training documentation photos.
// ============================================================================
import { toast, toDateInputValue, uid, TRAINING_TOPICS } from '../utils/utils.js';
import { createGpsCapture } from './gpsCapture.js';
import { createPhotoCapture } from './photoCapture.js';
import { saveActivity } from '../services/activityStore.js';
import { DB } from '../services/db.js';
import { getCurrentUser } from '../services/auth.js';
import { fileToDataUrl } from '../utils/imageUtils.js';

export async function renderTrainingForm(container, { week, onSaved }) {
  const gps = createGpsCapture(null, true);
  const photoCap = createPhotoCapture([], 'Training');
  let participants = []; // { id, name, farmerId, gender, village, attendance }
  let attendanceSheetDataUrl = null;

  function renderAttendanceRows() {
    return participants.map((p) => `
      <tr data-pid="${p.id}">
        <td><input type="text" class="p-name" value="${p.name || ''}" placeholder="Farmer name" /></td>
        <td><input type="text" class="p-farmerid" value="${p.farmerId || ''}" placeholder="ID" style="width:70px;" /></td>
        <td>
          <select class="p-gender">
            <option value="male" ${p.gender === 'male' ? 'selected' : ''}>M</option>
            <option value="female" ${p.gender === 'female' ? 'selected' : ''}>F</option>
          </select>
        </td>
        <td><input type="text" class="p-village" value="${p.village || ''}" placeholder="Village" /></td>
        <td>
          <select class="p-attendance">
            <option value="present" ${p.attendance === 'present' ? 'selected' : ''}>Present</option>
            <option value="absent" ${p.attendance === 'absent' ? 'selected' : ''}>Absent</option>
          </select>
        </td>
        <td><button type="button" class="btn btn-sm btn-outline p-remove">✕</button></td>
      </tr>`).join('');
  }

  container.innerHTML = `
    <form id="trainingForm">
      <fieldset>
        <legend>Training Information</legend>
        <div class="form-row cols-2">
          <div class="form-group"><label>Training Date *</label><input type="date" name="ActivityDate" required value="${toDateInputValue(new Date())}" /></div>
          <div class="form-group"><label>Training Location *</label><input type="text" name="Location" required /></div>
        </div>
        <div class="form-row cols-2">
          <div class="form-group"><label>Trainer</label><input type="text" name="Trainer" /></div>
          <div class="form-group"><label>Farmer Group</label><input type="text" name="FarmerGroup" /></div>
        </div>
        <div class="form-group"><label>GPS Coordinates *</label><div id="gpsSlot"></div></div>
      </fieldset>

      <fieldset>
        <legend>Training Topics (select all that apply)</legend>
        <div class="chip-select" id="topicChips">
          ${TRAINING_TOPICS.map((t) => `<div class="chip" data-topic="${t}">${t}</div>`).join('')}
        </div>
      </fieldset>

      <fieldset>
        <legend>Attendance</legend>
        <div class="table-wrap">
          <table id="attendanceTable">
            <thead><tr><th>Name</th><th>ID</th><th>Gender</th><th>Village</th><th>Status</th><th></th></tr></thead>
            <tbody id="attendanceBody">${renderAttendanceRows()}</tbody>
          </table>
        </div>
        <div class="btn-row mt-2">
          <button type="button" class="btn btn-secondary btn-sm" id="addParticipantBtn">➕ Add Participant</button>
          <label class="btn btn-outline btn-sm" style="cursor:pointer;">
            📎 Upload Attendance Sheet
            <input type="file" accept="image/*,.pdf" id="attendanceSheetInput" style="display:none;" />
          </label>
        </div>
        <div id="attendanceSheetPreview" class="mt-2 muted"></div>
      </fieldset>

      <fieldset>
        <legend>Training Documentation</legend>
        <div id="photoSlot"></div>
      </fieldset>

      <fieldset>
        <legend>Training Summary</legend>
        <div class="form-group"><label>Key Discussion Points</label><textarea name="KeyDiscussionPoints"></textarea></div>
        <div class="form-group"><label>Farmer Questions</label><textarea name="FarmerQuestions"></textarea></div>
        <div class="form-group"><label>Key Findings</label><textarea name="KeyFindings"></textarea></div>
        <div class="form-group"><label>Follow-up Actions</label><textarea name="FollowUpActions"></textarea></div>
        <div class="form-group"><label>Agronomist Comments</label><textarea name="AgronomistComments"></textarea></div>
      </fieldset>

      <div class="btn-row">
        <button type="submit" class="btn btn-primary btn-block">💾 Save Training Report</button>
      </div>
    </form>
  `;

  const gpsSlot = container.querySelector('#gpsSlot');
  gpsSlot.innerHTML = gps.render();
  gps.bind(gpsSlot);

  const photoSlot = container.querySelector('#photoSlot');
  photoSlot.innerHTML = photoCap.render();
  photoCap.bind(photoSlot);

  const selectedTopics = new Set();
  container.querySelector('#topicChips').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    const topic = chip.getAttribute('data-topic');
    if (selectedTopics.has(topic)) { selectedTopics.delete(topic); chip.classList.remove('selected'); }
    else { selectedTopics.add(topic); chip.classList.add('selected'); }
  });

  const attendanceBody = container.querySelector('#attendanceBody');
  function bindAttendanceRowEvents() {
    attendanceBody.querySelectorAll('tr').forEach((tr) => {
      const pid = tr.getAttribute('data-pid');
      tr.querySelector('.p-remove').addEventListener('click', () => {
        participants = participants.filter((p) => p.id !== pid);
        attendanceBody.innerHTML = renderAttendanceRows();
        bindAttendanceRowEvents();
      });
    });
  }
  bindAttendanceRowEvents();

  container.querySelector('#addParticipantBtn').addEventListener('click', () => {
    participants.push({ id: uid('PART'), name: '', farmerId: '', gender: 'male', village: '', attendance: 'present' });
    attendanceBody.innerHTML = renderAttendanceRows();
    bindAttendanceRowEvents();
  });

  container.querySelector('#attendanceSheetInput').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    attendanceSheetDataUrl = await fileToDataUrl(file);
    container.querySelector('#attendanceSheetPreview').textContent = `Attached: ${file.name}`;
  });

  function collectParticipants() {
    return Array.from(attendanceBody.querySelectorAll('tr')).map((tr, idx) => ({
      id: participants[idx] ? participants[idx].id : uid('PART'),
      name: tr.querySelector('.p-name').value,
      farmerId: tr.querySelector('.p-farmerid').value,
      gender: tr.querySelector('.p-gender').value,
      village: tr.querySelector('.p-village').value,
      attendance: tr.querySelector('.p-attendance').value,
    }));
  }

  const form = container.querySelector('#trainingForm');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const position = gps.getPosition();
    if (!position) { toast('Please capture GPS location before saving.', 'error'); return; }

    const fd = new FormData(form);
    const values = Object.fromEntries(fd.entries());
    const finalParticipants = collectParticipants();
    const maleCount = finalParticipants.filter((p) => p.gender === 'male' && p.attendance === 'present').length;
    const femaleCount = finalParticipants.filter((p) => p.gender === 'female' && p.attendance === 'present').length;
    const presentCount = finalParticipants.filter((p) => p.attendance === 'present').length;

    const activity = {
      ActivityType: 'farmer_training',
      ActivityDate: values.ActivityDate,
      Location: values.Location,
      Latitude: position.latitude, Longitude: position.longitude, GPSAccuracy: position.accuracy,
      GPSCapturedAt: position.capturedAt,
      Findings: values.KeyFindings,
      ActionRequired: values.FollowUpActions,
      _week: week,
    };

    const trainingId = uid('TRN');
    const detail = {
      store: 'trainings', keyField: 'TrainingID',
      data: {
        TrainingID: trainingId,
        Topics: Array.from(selectedTopics),
        Trainer: values.Trainer,
        FarmerGroup: values.FarmerGroup,
        ParticipantCount: presentCount,
        MaleParticipants: maleCount,
        FemaleParticipants: femaleCount,
        KeyDiscussionPoints: values.KeyDiscussionPoints,
        FarmerQuestions: values.FarmerQuestions,
        KeyFindings: values.KeyFindings,
        FollowUpActions: values.FollowUpActions,
        AgronomistComments: values.AgronomistComments,
      },
    };

    const photos = photoCap.getPhotos();
    if (attendanceSheetDataUrl) {
      photos.push({ id: uid('PHOTO'), dataUrl: attendanceSheetDataUrl, category: 'Attendance', capturedAt: new Date().toISOString() });
    }

    const savedActivity = await saveActivity(activity, detail, photos);

    for (const p of finalParticipants) {
      await DB.put('trainingParticipants', {
        ParticipantID: uid('TP'),
        TrainingID: trainingId,
        FarmerID: p.farmerId || null,
        FarmerName: p.name,
        Gender: p.gender,
        Village: p.village,
        Attendance: p.attendance,
      });
    }

    toast('Training report saved.', 'success');
    if (onSaved) onSaved();
  });
}
