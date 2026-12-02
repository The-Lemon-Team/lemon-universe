import {
  formatTimelineIsoStartDate,
  getTimelineDateAndTime,
  getTimelineTodayKey,
  shiftTimelineDateKey,
  snapMinutesToQuarterHour,
} from './timeline-date.utils';

describe('timeline-date.utils', () => {
  it('should resolve post-midnight Moscow time (00:10 MSK = 21:10 UTC) to the new Moscow day', () => {
    // Regression test for note-1795727439814-lsru (createdAt: 2026-11-26T21:10:39.465Z)
    const postMidnightMsk = new Date('2026-11-26T21:10:39.465Z');
    expect(getTimelineDateAndTime(postMidnightMsk)).toEqual({
      dateKey: '2026-11-27',
      time: '00:10',
      timeMinutes: 10,
    });
    expect(getTimelineTodayKey(postMidnightMsk)).toBe('2026-11-27');
  });

  it('should resolve 23:59 MSK (20:59 UTC) to the same Moscow day and 00:00 MSK without 24:00', () => {
    expect(getTimelineDateAndTime(new Date('2026-11-26T20:59:00.000Z'))).toEqual({
      dateKey: '2026-11-26',
      time: '23:59',
      timeMinutes: 23 * 60 + 59,
    });
    expect(getTimelineDateAndTime(new Date('2026-11-26T21:00:00.000Z'))).toEqual({
      dateKey: '2026-11-27',
      time: '00:00',
      timeMinutes: 0,
    });
  });

  it('should shift YYYY-MM-DD date keys cleanly across day and month boundaries', () => {
    expect(shiftTimelineDateKey('2026-11-26', 1)).toBe('2026-11-27');
    expect(shiftTimelineDateKey('2026-11-27', -1)).toBe('2026-11-26');
    expect(shiftTimelineDateKey('2026-11-30', 1)).toBe('2026-12-01');
  });

  it('should format Seasons startDate with explicit +03:00 offset instead of Z', () => {
    expect(formatTimelineIsoStartDate('2026-11-27', '00:10')).toBe('2026-11-27T00:10:00+03:00');
  });

  it('should snap post-midnight minutes to quarter-hour slots without clamping up to 08:00', () => {
    expect(snapMinutesToQuarterHour(10)).toBe('00:15');
    expect(snapMinutesToQuarterHour(0)).toBe('00:00');
    expect(snapMinutesToQuarterHour(1435)).toBe('23:45');
  });
});
