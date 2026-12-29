export interface CatalogSearchOption {
  value: string;
  label: string;
}

export function normalizeSearchText(value: string): string {
  return value.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es-MX");
}

export function matchCatalogOption(options: CatalogSearchOption[], query: string): CatalogSearchOption | undefined {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return undefined;
  return options.find((option) => normalizeSearchText(option.label) === normalizedQuery);
}
