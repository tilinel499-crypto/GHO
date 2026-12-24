export interface WorkQueueUser {
  nombre: string;
  username: string;
}

export function normalizeWorkResponsible(responsible: string | null | undefined) {
  return responsible?.trim() || "Sin asignar";
}

export function isAssignedToUser(responsible: string, user: WorkQueueUser) {
  const normalizedResponsible = normalizeIdentity(responsible);
  if (!normalizedResponsible || normalizedResponsible === "sin asignar") return false;

  return [user.nombre, user.username]
    .map(normalizeIdentity)
    .some((identity) => identity !== "" && identity === normalizedResponsible);
}

function normalizeIdentity(value: string) {
  return value
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("es-MX");
}
