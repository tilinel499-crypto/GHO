import { useEffect, useId, useRef, useState, type ChangeEvent, type FocusEvent } from "react";
import { matchCatalogOption, type CatalogSearchOption } from "../../utils/catalogSearch";

interface CatalogSearchFieldProps {
  id: string;
  label: string;
  value: string;
  options: CatalogSearchOption[];
  onChange: (value: string) => void;
  placeholder: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}

function CatalogSearchField({
  id,
  label,
  value,
  options,
  onChange,
  placeholder,
  required = false,
  disabled = false,
  className = "input mt-1",
}: CatalogSearchFieldProps) {
  const listId = `catalog-options-${useId().replace(/:/g, "")}`;
  const selected = options.find((option) => option.value === value);
  const [query, setQuery] = useState(selected?.label ?? "");
  const [touched, setTouched] = useState(false);
  const internalChange = useRef(false);
  const matchedOption = matchCatalogOption(options, query);
  const invalid = Boolean(query.trim()) && !matchedOption;
  const errorId = `${id}-catalog-error`;

  useEffect(() => {
    if (internalChange.current) {
      internalChange.current = false;
      return;
    }
    setQuery(selected?.label ?? "");
    setTouched(false);
  }, [selected?.label, value]);

  function updateQuery(event: ChangeEvent<HTMLInputElement>) {
    const nextQuery = event.target.value;
    const option = matchCatalogOption(options, nextQuery);
    setQuery(nextQuery);
    setTouched(false);
    internalChange.current = true;
    onChange(option?.value ?? "");
    event.currentTarget.setCustomValidity(nextQuery.trim() && !option
      ? "Selecciona un resultado existente del catálogo."
      : "");
  }

  function validateQuery(event: FocusEvent<HTMLInputElement>) {
    const option = matchCatalogOption(options, query);
    setTouched(true);
    if (option) {
      setQuery(option.label);
      event.currentTarget.setCustomValidity("");
      if (value !== option.value) {
        internalChange.current = true;
        onChange(option.value);
      }
      return;
    }
    event.currentTarget.setCustomValidity(query.trim()
      ? "Selecciona un resultado existente del catálogo."
      : "");
  }

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-slate-800">
        {label}
        <input
          id={id}
          className={className}
          type="text"
          list={listId}
          autoComplete="off"
          required={required}
          disabled={disabled}
          value={query}
          onChange={updateQuery}
          onBlur={validateQuery}
          placeholder={placeholder}
          aria-invalid={invalid}
          aria-describedby={invalid && touched ? errorId : undefined}
        />
      </label>
      <datalist id={listId}>
        {options.map((option) => <option key={option.value} value={option.label} />)}
      </datalist>
      {invalid && touched && <p id={errorId} role="alert" className="mt-1 text-xs text-red-700">Elige un resultado existente para vincular el registro.</p>}
    </div>
  );
}

export default CatalogSearchField;
