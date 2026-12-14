export type ReviewCalendarView = "month" | "week";

const DAY_MS = 24 * 60 * 60 * 1000;

export function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function parseDateKey(value: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return undefined;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
  return toLocalDateKey(date) === value ? date : undefined;
}

export function getCalendarDates(view: ReviewCalendarView, anchor: Date): Date[] {
  if (view === "week") {
    const monday = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate(), 12);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);
      return date;
    });
  }

  const firstOfMonth = new Date(anchor.getFullYear(), anchor.getMonth(), 1, 12);
  const gridStart = new Date(firstOfMonth);
  gridStart.setDate(firstOfMonth.getDate() - ((firstOfMonth.getDay() + 6) % 7));
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    return date;
  });
}

export function shiftCalendarAnchor(view: ReviewCalendarView, anchor: Date, amount: number): Date {
  const shifted = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate(), 12);
  if (view === "month") shifted.setMonth(shifted.getMonth() + amount, 1);
  else shifted.setDate(shifted.getDate() + amount * 7);
  return shifted;
}

export function differenceInCalendarDays(date: string, today: string): number | undefined {
  const dateValue = parseDateKey(date);
  const todayValue = parseDateKey(today);
  if (!dateValue || !todayValue) return undefined;
  const dateUtc = Date.UTC(dateValue.getFullYear(), dateValue.getMonth(), dateValue.getDate());
  const todayUtc = Date.UTC(todayValue.getFullYear(), todayValue.getMonth(), todayValue.getDate());
  return Math.round((dateUtc - todayUtc) / DAY_MS);
}
