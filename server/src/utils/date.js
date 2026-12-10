/**
 * Add calendar months using UTC arithmetic and month-end clamping
 * (e.g., Jan 31 + 1 month -> Feb 28/29 instead of overflowing into March).
 */
function addCalendarMonths(startDate, durationInMonths) {
  const start = startDate instanceof Date ? new Date(startDate.getTime()) : new Date(startDate);
  if (Number.isNaN(start.getTime())) {
    throw new Error('Invalid start date provided for membership calculation');
  }
  if (!Number.isInteger(durationInMonths) || durationInMonths < 1 || durationInMonths > 24) {
    throw new Error('durationInMonths must be a whole number between 1 and 24');
  }

  const year = start.getUTCFullYear();
  const month = start.getUTCMonth();
  const day = start.getUTCDate();
  const hours = start.getUTCHours();
  const minutes = start.getUTCMinutes();
  const seconds = start.getUTCSeconds();
  const ms = start.getUTCMilliseconds();

  const totalMonths = year * 12 + month + durationInMonths;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = totalMonths % 12;

  const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, daysInTargetMonth);

  return new Date(Date.UTC(targetYear, targetMonth, clampedDay, hours, minutes, seconds, ms));
}

function calculateMembershipPeriod(durationInMonths, baseDate = new Date()) {
  const startDate = baseDate instanceof Date ? new Date(baseDate.getTime()) : new Date(baseDate);
  if (Number.isNaN(startDate.getTime())) {
    throw new Error('Invalid start date');
  }
  const expiryDate = addCalendarMonths(startDate, durationInMonths);
  return { startDate, expiryDate };
}

module.exports = {
  addCalendarMonths,
  calculateMembershipPeriod,
};
