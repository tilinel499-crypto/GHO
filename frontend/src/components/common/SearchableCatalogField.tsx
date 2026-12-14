import { useMemo, useState, type KeyboardEvent } from "react";

export interface SearchableCatalogOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SearchableCatalogFieldProps {
  id: string;
  label: string;
  value: string;
  options: SearchableCatalogOption[];
  onChange: (value: string) => void;
  placeholder: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  createOptionLabel?: (query: string) => string | null;
  onCreateOption?: (query: string) => void;
  createOptionPending?: boolean;
  errorMessage?: string;
}

function SearchableCatalogField({
  id,
  label,
  value,
  options,
  onChange,
  placeholder,
  required = false,
  disabled = false,
  className = "input mt-1",
  createOptionLabel,
  onCreateOption,
  createOptionPending = false,
  errorMessage,
}: SearchableCatalogFieldProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  const filteredOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("es-MX");
    if (!normalizedQuery || (open && selected?.label === query)) return options;
    return options.filter((option) => option.label.toLocaleLowerCase("es-MX").includes(normalizedQuery));
  }, [open, options, query, selected?.label]);
  const listId = `${id}-options`;
  const createLabel = createOptionLabel?.(query.trim()) ?? null;
  const hasExactKey = options.some((option) =>
    option.label.split(" · ")[0].trim().toLocaleLowerCase("es-MX")
      === query.trim().toLocaleLowerCase("es-MX"));

  function choose(option: SearchableCatalogOption) {
    if (option.disabled) return;
    onChange(option.value);
    setQuery(option.label);
    setOpen(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") setOpen(false);
    if (event.key === "Enter" && open) {
      const exactOption = filteredOptions.find((option) => {
        const key = option.label.split(" · ")[0].trim();
        return !option.disabled && (
          option.label.toLocaleLowerCase("es-MX") === query.trim().toLocaleLowerCase("es-MX")
          || key.toLocaleLowerCase("es-MX") === query.trim().toLocaleLowerCase("es-MX")
        );
      });
      if (exactOption) {
        event.preventDefault();
        choose(exactOption);
      } else if (filteredOptions.length !== 1 || filteredOptions[0].disabled) {
        event.preventDefault();
      } else {
        event.preventDefault();
        choose(filteredOptions[0]);
      }
    }
  }

  return (
    <div className="relative">
      <label htmlFor={id} className="block text-sm font-semibold text-slate-800">
        {label}
        <input
          id={id}
          className={`${className}${errorMessage ? " border-rose-500" : ""}`}
          type="search"
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listId}
          aria-invalid={Boolean(errorMessage) || (required && !value)}
          aria-describedby={errorMessage ? `${id}-error` : undefined}
          required={required}
          disabled={disabled}
          value={open ? query : selected?.label ?? query}
          onFocus={() => {
            setQuery(selected?.label ?? query);
            setOpen(true);
          }}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          onChange={(event) => {
            const nextQuery = event.target.value;
            setQuery(nextQuery);
            setOpen(true);
            const normalizedQuery = nextQuery.trim().toLocaleLowerCase("es-MX");
            const exactOption = options.find((option) => {
              const key = option.label.split(" · ")[0].trim();
              return !option.disabled && normalizedQuery && (
                option.label.toLocaleLowerCase("es-MX") === normalizedQuery
                || key.toLocaleLowerCase("es-MX") === normalizedQuery
              );
            });
            onChange(exactOption?.value ?? "");
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
        />
      </label>
      {open && !disabled && <div
        id={listId}
        role="listbox"
        className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto border border-slate-300 bg-white py-1 shadow-lg"
      >
        {filteredOptions.length ? filteredOptions.map((option) => (
          <button
            key={option.value}
            type="button"
            role="option"
            aria-selected={option.value === value}
            disabled={option.disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(option)}
            className="block w-full px-3 py-2 text-left text-sm enabled:hover:bg-blue-50 disabled:cursor-not-allowed disabled:text-slate-400"
          >
            {option.label}
          </button>
        )) : <p className="px-3 py-2 text-sm text-slate-500">No hay coincidencias en el catálogo.</p>}
        {createLabel && !hasExactKey && <button
          type="button"
          role="option"
          aria-selected="false"
          disabled={createOptionPending}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            setOpen(false);
            onCreateOption?.(query.trim());
          }}
          className="block w-full border-t border-slate-200 px-3 py-2 text-left text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:cursor-wait disabled:opacity-60"
        >
          {createOptionPending ? "Registrando unidad…" : createLabel}
        </button>}
      </div>}
      {open && !disabled && filteredOptions.some((option) => option.disabled) && (
        <p className="mt-1 text-xs text-slate-500">Los elementos atenuados no están disponibles para este movimiento.</p>
      )}
      {errorMessage && <p id={`${id}-error`} className="mt-1 text-xs font-medium text-rose-800">{errorMessage}</p>}
    </div>
  );
}

export default SearchableCatalogField;
