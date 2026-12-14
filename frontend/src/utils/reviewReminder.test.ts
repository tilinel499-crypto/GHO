import { describe, expect, it } from "vitest";
import { daySinceReview, isReviewReminderDue, wasReviewAttendedAfter } from "./reviewReminder";

describe("review reminder timing", () => {
  const today = new Date(2026, 10, 26);

  it("becomes due after two full calendar days", () => {
    expect(daySinceReview("2026-11-24", today)).toBe(2);
    expect(isReviewReminderDue("2026-11-24", today)).toBe(true);
    expect(isReviewReminderDue("2026-11-25", today)).toBe(false);
  });

  it("does not mark malformed or future review dates as due", () => {
    expect(isReviewReminderDue("not-a-date", today)).toBe(false);
    expect(isReviewReminderDue("2026-11-27", today)).toBe(false);
  });

  it("clears the reminder only for an attendance recorded on or after the last review", () => {
    expect(wasReviewAttendedAfter("2026-11-24", "2026-11-26T10:15:00")).toBe(true);
    expect(wasReviewAttendedAfter("2026-11-24", "2026-11-23T10:15:00")).toBe(false);
    expect(wasReviewAttendedAfter("invalid", "2026-11-26T10:15:00")).toBe(false);
  });
});
