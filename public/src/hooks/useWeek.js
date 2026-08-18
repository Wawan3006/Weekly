// ============================================================================
// useWeek.js — reporting-week selection state (Section 4).
// Persists the currently selected week (for viewing) in DB.meta so it
// survives refreshes; defaults to the current ISO week.
// ============================================================================
import { isoWeekInfo } from '../utils/utils.js';
import { DB } from '../services/db.js';

export async function getSelectedWeek() {
  const saved = await DB.getMeta('selectedWeek');
  if (saved) {
    return {
      weekNumber: saved.weekNumber,
      weekYear: saved.weekYear,
      startDate: new Date(saved.startDate),
      endDate: new Date(saved.endDate),
    };
  }
  return isoWeekInfo(new Date());
}

export async function setSelectedWeek(week) {
  await DB.setMeta('selectedWeek', {
    weekNumber: week.weekNumber,
    weekYear: week.weekYear,
    startDate: week.startDate.toISOString(),
    endDate: week.endDate.toISOString(),
  });
}

export function shiftWeek(week, deltaWeeks) {
  const base = new Date(week.startDate);
  base.setDate(base.getDate() + deltaWeeks * 7);
  return isoWeekInfo(base);
}

export function isCurrentWeek(week) {
  const now = isoWeekInfo(new Date());
  return now.weekNumber === week.weekNumber && now.weekYear === week.weekYear;
}
