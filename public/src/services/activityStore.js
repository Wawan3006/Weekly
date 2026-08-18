// ============================================================================
// activityStore.js — shared save/query logic for Activities + their detail
// records (FarmerVisits, FarmPlots, Trainings, SupplierVisits) and Photos.
// Every save: (1) writes to IndexedDB immediately (offline-safe), then
// (2) enqueues an outbox entry so sync.js pushes it to the server once
// online. This is the single place that implements the offline-first
// contract described in Section 18, so every form behaves identically.
// ============================================================================
import { DB } from './db.js';
import { uid, nowIso } from '../utils/utils.js';
import { getCurrentUser } from './auth.js';
import { getOrCreateWeeklyReport } from './reportStore.js';

export async function saveActivity(activity, detail, photos = []) {
  const user = getCurrentUser();
  const now = nowIso();
  const isNew = !activity.ActivityID;
  const activityId = activity.ActivityID || uid('ACT');

  const report = await getOrCreateWeeklyReport(activity._week);

  const fullActivity = {
    ...activity,
    ActivityID: activityId,
    ReportID: report.ReportID,
    AgronomistID: user.UserID,
    AgronomistName: user.Name,
    RegionID: user.RegionID,
    WeekNumber: activity._week.weekNumber,
    WeekYear: activity._week.weekYear,
    Status: activity.Status || 'completed',
    CreatedAt: activity.CreatedAt || now,
    UpdatedAt: now,
    _syncStatus: 'pending',
  };
  delete fullActivity._week;

  await DB.put('activities', fullActivity);
  await DB.enqueueOutbox({ entity: 'activity', op: isNew ? 'create' : 'update', payload: fullActivity });

  if (detail) {
    const { store, keyField, data } = detail;
    const detailId = data[keyField] || uid(store.toUpperCase());
    const fullDetail = { ...data, [keyField]: detailId, ActivityID: activityId };
    await DB.put(store, fullDetail);
  }

  for (const photo of photos) {
    const photoRecord = {
      PhotoID: photo.id,
      ActivityID: activityId,
      Category: photo.category,
      FileURL: photo.dataUrl,
      DateTime: photo.capturedAt || now,
      Latitude: activity.Latitude || null,
      Longitude: activity.Longitude || null,
      AgronomistID: user.UserID,
    };
    await DB.put('photos', photoRecord);
    await DB.enqueueOutbox({ entity: 'photo', op: 'create', payload: photoRecord });
  }

  await DB.logAudit(user, isNew ? 'create_activity' : 'update_activity', 'Activity', activityId, activity.ActivityType);
  return fullActivity;
}

export async function getActivitiesForWeek(agronomistId, week) {
  const all = await DB.getAll('activities');
  return all.filter((a) => a.AgronomistID === agronomistId && a.WeekNumber === week.weekNumber && a.WeekYear === week.weekYear);
}

export async function getAllActivitiesForUser(user) {
  const all = await DB.getAll('activities');
  if (user.Role === 'agronomist') return all.filter((a) => a.AgronomistID === user.UserID);
  if (user.Role === 'manager') return all.filter((a) => !user.RegionID || a.RegionID === user.RegionID);
  return all; // admin sees all
}

export async function getPhotosForActivity(activityId) {
  const all = await DB.getAll('photos');
  return all.filter((p) => p.ActivityID === activityId);
}

export async function deleteActivity(activityId) {
  await DB.del('activities', activityId);
}
