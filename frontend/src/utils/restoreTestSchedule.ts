export interface RestoreTestFact {
  resultado: "EXITOSA" | "FALLIDA";
  fechaPrueba: string;
}

export interface RestoreTestSchedule {
  nextDate: string | null;
  due: boolean;
}

export function getRestoreTestSchedule(latestTest: RestoreTestFact | undefined, today: string): RestoreTestSchedule {
  if (!latestTest || latestTest.resultado !== "EXITOSA") return { nextDate: null, due: true };
  const [year, month, day] = latestTest.fechaPrueba.slice(0, 10).split("-").map(Number);
  const nextDate = new Date(Date.UTC(year, month - 1, day + 90)).toISOString().slice(0, 10);
  return { nextDate, due: nextDate <= today };
}
