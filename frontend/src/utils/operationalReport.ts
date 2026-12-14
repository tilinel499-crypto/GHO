export type OperationalActivityType =
  | "Revisión"
  | "Incidencia"
  | "Orden"
  | "Operación diaria"
  | "Entrega de turno";

export interface OperationalReportEntry {
  id: string;
  fecha: string;
  tipo: OperationalActivityType;
  terminal: string;
  folio: string;
  titulo: string;
  estado: string;
  responsable: string;
  detalle: string;
  href: string;
}

export interface OperationalReportFilters {
  desde: string;
  hasta: string;
  terminal: string;
  tipo: OperationalActivityType | "";
  responsable: string;
}

export function filterOperationalReportEntries(
  entries: readonly OperationalReportEntry[],
  filters: OperationalReportFilters,
): OperationalReportEntry[] {
  if (filters.desde && filters.hasta && filters.desde > filters.hasta) return [];
  return entries.filter((entry) =>
    (!filters.desde || entry.fecha >= filters.desde)
    && (!filters.hasta || entry.fecha <= filters.hasta)
    && (!filters.terminal || entry.terminal === filters.terminal)
    && (!filters.tipo || entry.tipo === filters.tipo)
    && (!filters.responsable || entry.responsable === filters.responsable));
}

export function countOperationalReportEntries(entries: readonly OperationalReportEntry[]) {
  return entries.reduce<Record<OperationalActivityType, number>>((counts, entry) => {
    counts[entry.tipo] += 1;
    return counts;
  }, {
    "Revisión": 0,
    Incidencia: 0,
    Orden: 0,
    "Operación diaria": 0,
    "Entrega de turno": 0,
  });
}
