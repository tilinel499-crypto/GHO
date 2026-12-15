export interface ManagerQuickRange {
  label: string;
  from: string;
  to: string;
}

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getManagerQuickRange(preset: string, today: Date): ManagerQuickRange {
  const to = dateKey(today);

  if (preset === "week") {
    const start = new Date(today);
    start.setDate(today.getDate() - ((today.getDay() + 6) % 7));
    return { label: "Esta semana", from: dateKey(start), to };
  }
  if (preset === "month") {
    return {
      label: "Mes actual",
      from: dateKey(new Date(today.getFullYear(), today.getMonth(), 1)),
      to,
    };
  }
  if (preset === "quarter") {
    const start = new Date(today);
    start.setDate(today.getDate() - 89);
    return { label: "Últimos 90 días", from: dateKey(start), to };
  }
  return { label: "Hoy", from: to, to };
}
