/**
 * Checks if a given date (YYYY-MM-DD string or Date object) is a holiday according to academic calendar events.
 * Handles both single-day events (e.date) and date-range events (e.startDate to e.endDate).
 *
 * @param {string|Date} dateToCheck - Target date in YYYY-MM-DD format
 * @param {Array} calendarEvents - Array of calendar event objects
 * @returns {Object|null} - Matching holiday event object or null
 */
export function getHolidayForDate(dateToCheck, calendarEvents = []) {
  if (!dateToCheck || !Array.isArray(calendarEvents)) return null;

  let target = '';
  if (dateToCheck instanceof Date) {
    target = dateToCheck.toISOString().split('T')[0];
  } else {
    target = String(dateToCheck).trim().split('T')[0];
  }

  for (const event of calendarEvents) {
    if (!event || event.type !== 'Holiday') continue;

    const start = event.startDate || event.date;
    const end = event.endDate || event.date || start;

    if (start && end) {
      if (target >= start && target <= end) {
        return event;
      }
    } else if (event.date === target || start === target) {
      return event;
    }
  }

  return null;
}

/**
 * Calculates the number of days between two YYYY-MM-DD dates inclusive.
 */
export function getDaysCount(startDate, endDate) {
  if (!startDate) return 0;
  if (!endDate || startDate === endDate) return 1;
  const d1 = new Date(startDate);
  const d2 = new Date(endDate);
  const diffTime = Math.abs(d2 - d1);
  return Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1;
}
