export interface DiscoFiltersState {
  estado: string;
  terminal: string;
  fecha: string;
  unidad: string;
}

export interface DiscoFiltersProps {
  values?: DiscoFiltersState;
  onChange?: (nextValues: DiscoFiltersState) => void;
  onReset?: () => void;
}

export function DiscoFilters(_props: DiscoFiltersProps) {
  return null;
}