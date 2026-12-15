import type {
  IncidentRecord,
  ReviewRecord,
  WorkOrderRecord,
} from "../context/OperationsContext";
import type { DailyTechnicalOperationRecord } from "../services/api";

export interface PersonnelPerformance {
  responsible: string;
  operations: number;
  reviews: number;
  incidents: number;
  closedOrders: number;
  openOrders: number;
  overdueOrders: number;
  totalActivity: number;
}

export interface RecurrentIncident {
  diskId: string;
  diskKey: string;
  count: number;
  openCount: number;
  terminal: string;
  types: string[];
}

export function buildPersonnelPerformance(
  operations: DailyTechnicalOperationRecord[],
  reviews: ReviewRecord[],
  incidents: IncidentRecord[],
  orders: WorkOrderRecord[],
  today: string,
): PersonnelPerformance[] {
  const names = new Set([
    ...operations.map((item) => item.responsable),
    ...reviews.map((item) => item.responsable),
    ...incidents.map((item) => item.responsable),
    ...orders.map((item) => item.responsable),
  ].filter((name) => Boolean(name?.trim())));

  return [...names].map((responsible) => {
    const personOperations = operations.filter((item) => item.responsable === responsible);
    const personReviews = reviews.filter((item) => item.responsable === responsible);
    const personIncidents = incidents.filter((item) => item.responsable === responsible);
    const personOrders = orders.filter((item) => item.responsable === responsible);
    const closedOrders = personOrders.filter((item) => item.estado === "Finalizada").length;
    const openOrders = personOrders.filter((item) => item.estado !== "Finalizada").length;
    const overdueOrders = personOrders.filter((item) =>
      item.estado !== "Finalizada" && Boolean(item.vencimiento && item.vencimiento < today)).length;

    return {
      responsible,
      operations: personOperations.length,
      reviews: personReviews.length,
      incidents: personIncidents.length,
      closedOrders,
      openOrders,
      overdueOrders,
      totalActivity: personOperations.length + personReviews.length + personIncidents.length + closedOrders,
    };
  }).sort((first, second) =>
    second.totalActivity - first.totalActivity
      || first.responsible.localeCompare(second.responsible, "es-MX"));
}

export function buildRecurrentIncidents(
  incidents: IncidentRecord[],
  diskKeys: Map<string, string>,
  diskTerminals: Map<string, string>,
): RecurrentIncident[] {
  const groups = new Map<string, IncidentRecord[]>();

  for (const incident of incidents) {
    if (!incident.discoId) continue;
    const diskIncidents = groups.get(incident.discoId) ?? [];
    diskIncidents.push(incident);
    groups.set(incident.discoId, diskIncidents);
  }

  return [...groups.entries()].map(([diskId, diskIncidents]) => ({
    diskId,
    diskKey: diskKeys.get(diskId) || `Disco ${diskId}`,
    count: diskIncidents.length,
    openCount: diskIncidents.filter((incident) => incident.estado !== "Solucionado").length,
    terminal: diskTerminals.get(diskId) || "Sin base",
    types: [...new Set(diskIncidents.map((incident) => incident.tipo).filter(Boolean))].slice(0, 3),
  })).filter((item) => item.count >= 2)
    .sort((first, second) =>
      second.openCount - first.openCount
        || second.count - first.count
        || first.diskKey.localeCompare(second.diskKey, "es-MX"));
}
