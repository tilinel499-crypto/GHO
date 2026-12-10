export interface DiscoSearchFiltersState {
  clave: string;
  serie: string;
  terminal: string;
  unidad: string;
  marca: string;
  estado: string;
}

export interface DiscoSearchFiltersProps {
  values?: DiscoSearchFiltersState;
  onChange?: (nextValues: DiscoSearchFiltersState) => void;
  onReset?: () => void;
}

export function DiscoSearchFilters(_props: DiscoSearchFiltersProps) {
  return null;
}