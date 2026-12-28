export interface WorkloadAssignment {
  responsible: string;
  item: string;
}

export function findResponsibleWorkloadConflicts(assignments: WorkloadAssignment[]): [string, string[]][] {
  const grouped = new Map<string, string[]>();
  for (const assignment of assignments) {
    const responsible = assignment.responsible.trim();
    if (!responsible) continue;
    const items = grouped.get(responsible) ?? [];
    items.push(assignment.item);
    grouped.set(responsible, items);
  }
  return [...grouped.entries()].filter(([, items]) => items.length > 1);
}
