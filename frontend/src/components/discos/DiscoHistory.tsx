export interface DiscoHistoryEntry {
  fecha: string;
  accion: string;
  usuario: string;
  descripcion: string;
}

export interface DiscoHistoryProps {
  entries?: DiscoHistoryEntry[];
}

export function DiscoHistory(_props: DiscoHistoryProps) {
  return null;
}