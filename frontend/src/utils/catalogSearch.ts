export interface CatalogSearchOption {
  value: string;
  label: string;
}

export function matchCatalogOption(options: CatalogSearchOption[], query: string): CatalogSearchOption | undefined {
  const normalizedQuery = query.trim().toLocaleLowerCase("es-MX");
  if (!normalizedQuery) return undefined;
  return options.find((option) => option.label.trim().toLocaleLowerCase("es-MX") === normalizedQuery);
}
