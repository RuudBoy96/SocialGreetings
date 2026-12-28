/** Builds a clock time as if it were UTC, or null if the date does not exist. */
export function clockTime(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second = 0,
): number | null {
  const fullYear = year < 100 ? 2000 + year : year;
  if (hour > 23 || minute > 59 || second > 59) return null;
  const time = Date.UTC(fullYear, month - 1, day, hour, minute, second);
  const date = new Date(time);
  const exists = date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return exists ? time : null;
}

export function to24Hour(hour: number, meridiem: string | undefined): number {
  if (!meridiem) return hour;
  return (hour % 12) + (meridiem.toLowerCase() === "p" ? 12 : 0);
}

/** Converts a real instant to the clock time on this device. */
export function localClockTime(epochMs: number): number {
  return epochMs - new Date(epochMs).getTimezoneOffset() * 60_000;
}
