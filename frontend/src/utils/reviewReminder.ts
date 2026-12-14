export const REVIEW_REMINDER_AFTER_DAYS = 2;

export function daySinceReview(dateKey: string, today: Date): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const lastReview = Date.UTC(year, month - 1, day);
  const checkDate = new Date(lastReview);

  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) return null;

  const todayDate = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.floor((todayDate - lastReview) / 86_400_000);
}

export function isReviewReminderDue(dateKey: string, today: Date): boolean {
  const elapsedDays = daySinceReview(dateKey, today);
  return elapsedDays !== null && elapsedDays >= REVIEW_REMINDER_AFTER_DAYS;
}

export function wasReviewAttendedAfter(lastReviewDate: string, attendedAt: string): boolean {
  const attendedDate = attendedAt.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(lastReviewDate) &&
    /^\d{4}-\d{2}-\d{2}$/.test(attendedDate) &&
    attendedDate >= lastReviewDate;
}
