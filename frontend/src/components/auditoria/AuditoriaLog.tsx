export interface AuditoriaEntry {
  fecha: string;
  usuario: string;
  accion: string;
  modulo: string;
  detalle: string;
}

export interface AuditoriaLogProps {
  entries?: AuditoriaEntry[];
}

export function AuditoriaLog(_props: AuditoriaLogProps) {
  return null;
}