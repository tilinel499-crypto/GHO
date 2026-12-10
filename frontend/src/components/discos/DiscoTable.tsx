export interface DiscoTableRow {
  clave: string;
  serie: string;
  marca: string;
  terminal: string;
  unidad: string;
  estado: string;
}

export interface DiscoTableProps {
  rows?: DiscoTableRow[];
  isLoading?: boolean;
}

export function DiscoTable(_props: DiscoTableProps) {
  return null;
}