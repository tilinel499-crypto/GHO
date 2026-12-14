import { useEffect, useId, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { fetchSharedCatalogOptions, saveSharedCatalogOption, type SharedCatalogKey } from "../../services/api";

interface SharedCatalogFieldProps {
  id: string;
  label: string;
  catalog: SharedCatalogKey;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  suggestions?: string[];
  required?: boolean;
  maxLength?: number;
  className?: string;
}

const noSuggestions: string[] = [];

function normalize(value: string) {
  return value.trim().replace(/\s+/g, " ").normalize("NFD").replace(/\p{M}+/gu, "").toLocaleLowerCase("es-MX");
}

function mergeOptions(...groups: string[][]) {
  const values = new Map<string, string>();
  groups.flat().forEach((value) => {
    const trimmed = value.trim().replace(/\s+/g, " ");
    const key = normalize(trimmed);
    if (key && !values.has(key)) values.set(key, trimmed);
  });
  return [...values.values()].sort((first, second) => first.localeCompare(second, "es-MX"));
}

function SharedCatalogField({
  id,
  label,
  catalog,
  value,
  onChange,
  placeholder,
  suggestions = noSuggestions,
  required = false,
  maxLength = 120,
  className = "input mt-1",
}: SharedCatalogFieldProps) {
  const { user } = useAuth();
  const listId = `shared-catalog-${useId().replace(/:/g, "")}`;
  const [savedOptions, setSavedOptions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const canCreate = user?.rol === "Administrador" || user?.rol === "Supervisor" || user?.rol === "Tecnico";

  useEffect(() => {
    let active = true;
    fetchSharedCatalogOptions(catalog)
      .then((options) => {
        if (active) setSavedOptions(options.map((option) => option.valor));
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar las opciones compartidas.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [catalog]);

  const options = useMemo(() => mergeOptions(suggestions, savedOptions), [savedOptions, suggestions]);
  const normalizedValue = normalize(value);
  const existingOption = options.find((option) => normalize(option) === normalizedValue);
  const canSaveValue = Boolean(normalizedValue) && !existingOption && canCreate;

  async function saveOption() {
    if (!canSaveValue || saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const saved = await saveSharedCatalogOption(catalog, value.trim().replace(/\s+/g, " "));
      setSavedOptions((current) => mergeOptions(current, [saved.valor]));
      onChange(saved.valor);
      setNotice("Opción guardada y disponible para toda la empresa.");
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar la opción compartida.");
    } finally {
      setSaving(false);
    }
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
          maxLength={maxLength}
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            setNotice("");
          }}
          placeholder={placeholder}
        />
      </label>
      <datalist id={listId}>
        {options.map((option) => <option key={normalize(option)} value={option} />)}
      </datalist>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
        {loading ? <span className="text-[11px] text-slate-400">Cargando opciones compartidas…</span>
          : <span className="text-[11px] text-slate-500">Las opciones nuevas se comparten con toda la empresa.</span>}
        {canSaveValue && <button type="button" className="text-xs font-semibold text-blue-700 underline disabled:opacity-50" onClick={() => void saveOption()} disabled={saving}>
          {saving ? "Guardando opción…" : `Guardar “${value.trim()}” como opción`}
        </button>}
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
      {notice && <p role="status" className="mt-1 text-xs text-emerald-700">{notice}</p>}
    </div>
  );
}

export default SharedCatalogField;
