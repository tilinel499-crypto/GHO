import { describe, expect, it } from "vitest";
import {
  differenceInCalendarDays,
  getCalendarDates,
  parseDateKey,
  shiftCalendarAnchor,
  toLocalDateKey,
} from "./reviewCalendar";

describe("review calendar dates", () => {
  it("builds a Monday-first month grid including adjacent month dates", () => {
    const dates = getCalendarDates("month", new Date(2026, 11, 5, 12));

    expect(dates).toHaveLength(42);
    expect(toLocalDateKey(dates[0])).toBe("2026-11-30");
    expect(toLocalDateKey(dates[5])).toBe("2026-12-05");
    expect(toLocalDateKey(dates[41])).toBe("2027-01-10");
  });

  it("builds a Monday-first week around its anchor", () => {
    const dates = getCalendarDates("week", new Date(2026, 11, 5, 12));

    expect(dates.map(toLocalDateKey)).toEqual([
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
  });

  it("shifts calendar pages and handles year boundaries", () => {
    expect(toLocalDateKey(shiftCalendarAnchor("month", new Date(2026, 11, 5), 1))).toBe("2027-01-01");
    expect(toLocalDateKey(shiftCalendarAnchor("week", new Date(2026, 11, 5), -1))).toBe("2026-11-28");
  });

  it("rejects invalid date keys and computes day differences without time-zone drift", () => {
    expect(parseDateKey("2026-02-30")).toBeUndefined();
    expect(differenceInCalendarDays("2026-12-07", "2026-12-05")).toBe(2);
    expect(differenceInCalendarDays("bad-date", "2026-12-05")).toBeUndefined();
  });
});
