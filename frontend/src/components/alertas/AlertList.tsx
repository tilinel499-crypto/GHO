export interface AlertItem {
  titulo: string;
  prioridad: "alta" | "media" | "baja";
  fecha: string;
  descripcion: string;
}

export interface AlertListProps {
  alerts?: AlertItem[];
}

export function AlertList(_props: AlertListProps) {
  return null;
}