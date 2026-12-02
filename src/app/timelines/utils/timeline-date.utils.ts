export const TIMELINE_TIMEZONE = 'Europe/Moscow';
export const TIMELINE_UTC_OFFSET = '+03:00';
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface TimelineDateAndTime {
  dateKey: string;
  time: string;
  timeMinutes: number;
}

/**
 * Returns calendar date (YYYY-MM-DD), wall-clock time (HH:mm), and minutes
 * consistently in Europe/Moscow (+03:00) so post-midnight notes (00:00–02:59 MSK)
 * never inherit the previous UTC date.
 */
export function getTimelineDateAndTime(now: Date = new Date()): TimelineDateAndTime {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: TIMELINE_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);

    const byType = new Map(parts.map((p) => [p.type, p.value]));
    const year = byType.get('year');
    const month = byType.get('month');
    const day = byType.get('day');
    const rawHour = byType.get('hour');
    const minute = byType.get('minute');

    if (year && month && day && rawHour !== undefined && minute !== undefined) {
      const hh = Number(rawHour) % 24;
      const mm = Number(minute) % 60;
      return {
        dateKey: `${year}-${month}-${day}`,
        time: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`,
        timeMinutes: hh * 60 + mm,
      };
    }
  } catch {
    // Fallback to local wall-clock calendar fields rather than UTC toISOString().
  }

  const hh = now.getHours();
  const mm = now.getMinutes();
  return {
    dateKey: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
    time: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`,
    timeMinutes: hh * 60 + mm,
  };
}

export function getTimelineTodayKey(now: Date = new Date()): string {
  return getTimelineDateAndTime(now).dateKey;
}

export function getTimelineTimeString(now: Date = new Date()): string {
  return getTimelineDateAndTime(now).time;
}

export function getTimelineMinutes(now: Date = new Date()): number {
  return getTimelineDateAndTime(now).timeMinutes;
}

/** Shifts a YYYY-MM-DD dateKey by the given delta in days using UTC noon to avoid DST drift. */
export function shiftTimelineDateKey(dateKey: string, days: number): string {
  const base = DATE_KEY_RE.test(dateKey) ? dateKey : getTimelineTodayKey();
  const dt = new Date(`${base}T12:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

/** Formats dateKey + HH:mm into an ISO-8601 timestamp with explicit +03:00 offset for Seasons sync. */
export function formatTimelineIsoStartDate(
  dateKey: string,
  time: string,
  offset: string = TIMELINE_UTC_OFFSET,
): string {
  const cleanTime = time.length === 5 ? `${time}:00` : time;
  return `${dateKey}T${cleanTime}${offset}`;
}

/** Snaps total minutes in [0, 1439] to the nearest 15-minute HH:mm slot without clamping to 08:00. */
export function snapMinutesToQuarterHour(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 45, Math.round(totalMinutes / 15) * 15));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
