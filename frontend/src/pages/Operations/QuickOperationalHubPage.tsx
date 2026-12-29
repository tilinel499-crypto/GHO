import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { fetchBandejas, fetchDisks, fetchManagedUnits, type BandejaRecord, type ManagedUnitRecord } from "../../services/api";
import { isRouteAllowedForRole } from "../../config/roleAccess";
import { normalizeSearchText } from "../../utils/catalogSearch";
import type { DiskRecord } from "../../context/OperationsContext";

type SearchKind = "Disco" | "Unidad" | "Bandeja";

export default function QuickOperationalHubPage() {
  const { user } = useAuth();
  const [disks, setDisks] = useState<DiskRecord[]>([]);
  const [units, setUnits] = useState<ManagedUnitRecord[]>([]);
  const [trays, setTrays] = useState<BandejaRecord[]>([]);
  const [kind, setKind] = useState<SearchKind>("Disco");
  const [query, setQuery] = useState("");
  const [selectedDiskId, setSelectedDiskId] = useState("");
  const [selectedUnitId, setSelectedUnitId] = useState("");
  const [selectedTrayId, setSelectedTrayId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const canScan = isRouteAllowedForRole(user?.rol ?? "", "/captura-rapida");

  useEffect(() => {
    let active = true;
    Promise.all([fetchDisks(), fetchManagedUnits(), fetchBandejas()])
      .then(([loadedDisks, loadedUnits, loadedTrays]) => {
        if (!active) return;
        setDisks(loadedDisks);
        setUnits(loadedUnits);
        setTrays(loadedTrays);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudo cargar la operación rápida.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const normalizedQuery = normalizeSearchText(query);
  const filteredDisks = disks.filter((disk) =>
    normalizeSearchText(`${disk.clave} ${disk.numeroSerie} ${disk.unidad} ${disk.terminal}`).includes(normalizedQuery))
    .slice(0, 8);
  const filteredUnits = units.filter((unit) =>
    normalizeSearchText(`${unit.clave} ${unit.nombre} ${unit.terminalNombre ?? ""}`).includes(normalizedQuery))
    .slice(0, 8);
  const filteredTrays = trays.filter((tray) =>
    normalizeSearchText(`${tray.codigoQr} ${tray.posicion} ${tray.unidad ?? ""} ${tray.discoClave ?? ""}`).includes(normalizedQuery))
    .slice(0, 8);
  const visibleResultCount = kind === "Disco" ? filteredDisks.length
    : kind === "Unidad" ? filteredUnits.length
      : filteredTrays.length;

  const selectedDisk = disks.find((disk) => disk.id === selectedDiskId);
  const selectedUnit = units.find((unit) => unit.id === selectedUnitId);
  const selectedTray = trays.find((tray) => tray.id === selectedTrayId);
  const selectedContext = selectedDisk
    ? { title: selectedDisk.clave, detail: `${selectedDisk.terminal || "Sin terminal"} · Unidad ${selectedDisk.unidad || "sin asignar"}` }
    : selectedUnit
      ? { title: selectedUnit.clave, detail: `${selectedUnit.terminalNombre || "Sin terminal"} · ${selectedUnit.nombre}` }
      : selectedTray
        ? { title: selectedTray.codigoQr, detail: `${selectedTray.unidad || "Sin unidad"} · Bandeja ${selectedTray.posicion}` }
        : null;

  function selectKind(next: SearchKind) {
    setKind(next);
    setQuery("");
    setSelectedDiskId("");
    setSelectedUnitId("");
    setSelectedTrayId("");
  }

  const actions = useMemo(() => {
    const diskParam = selectedDisk ? `?disk=${encodeURIComponent(selectedDisk.id)}` : "";
    const unitParam = selectedUnit ? `?unidadId=${encodeURIComponent(selectedUnit.id)}${selectedTray ? `&bandeja=${encodeURIComponent(selectedTray.codigoQr)}` : ""}` : "";
    const trayParam = selectedTray ? `?unidadId=${encodeURIComponent(selectedTray.unidadId ?? "")}&bandeja=${encodeURIComponent(selectedTray.codigoQr)}` : "";
    const contextParam = diskParam || unitParam || trayParam;
    return [
      { label: "Registrar revisión", detail: "Lecturas, resultado y siguiente revisión.", to: `/revisiones/nueva${diskParam || trayParam}`, enabled: Boolean(selectedDisk || selectedTray) },
      { label: "Cambio D1/D2", detail: "Instalar, retirar o cambiar disco.", to: `/operacion-diaria${contextParam}`, enabled: Boolean(selectedDisk || selectedUnit || selectedTray) },
      { label: "Reportar incidencia", detail: "Problema detectado en el activo.", to: `/incidencias?new=1${selectedDisk ? `&disk=${encodeURIComponent(selectedDisk.id)}` : ""}`, enabled: Boolean(selectedDisk) },
      { label: "Registrar movimiento", detail: "Traslado o cambio de ubicación.", to: `/movimientos?new=1${selectedDisk ? `&disk=${encodeURIComponent(selectedDisk.id)}` : ""}`, enabled: Boolean(selectedDisk) },
    ];
  }, [selectedDisk, selectedUnit, selectedTray]);

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-5 rounded-[24px] bg-slate-950 px-5 py-6 text-white">
        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-sky-300">Operación rápida</p>
        <h1 className="mt-2 text-3xl font-bold">¿Qué necesitas hacer?</h1>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p className="max-w-2xl text-sm leading-6 text-slate-300">Busca el activo una sola vez y elige la siguiente acción.</p>
          {canScan && <Link to="/captura-rapida?camera=1" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-sky-300 px-4 text-sm font-bold text-slate-950 hover:bg-sky-200">Escanear con cámara</Link>}
        </div>
      </header>

      {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid grid-cols-3 gap-2">
          {(["Disco", "Unidad", "Bandeja"] as SearchKind[]).map((item) =>
            <button
              key={item}
              type="button"
              aria-pressed={kind === item}
              onClick={() => selectKind(item)}
              className={`min-h-12 rounded-xl border text-sm font-bold ${kind === item ? "border-blue-700 bg-blue-700 text-white" : "border-slate-300 bg-white text-slate-700"}`}
            >
              {item}
            </button>)}
        </div>

        <label className="mt-4 block text-sm font-semibold text-slate-700">
          Buscar {kind.toLocaleLowerCase("es-MX")}
          <input
            data-shortcut-search
            enterKeyHint="search"
            className="input mt-2 min-h-12"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={kind === "Disco" ? "Clave, serie, unidad o terminal" : kind === "Unidad" ? "Clave, nombre o terminal" : "Código, unidad o disco"}
          />
        </label>

        {loading ? <p className="py-8 text-center text-sm text-slate-500">Cargando activos…</p> : (
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {kind === "Disco" && filteredDisks.map((disk) =>
              <button key={disk.id} type="button" onClick={() => { setSelectedDiskId(disk.id); setSelectedUnitId(""); setSelectedTrayId(""); }} className={`min-h-14 rounded-xl border p-3 text-left ${selectedDiskId === disk.id ? "border-blue-700 bg-blue-50" : "border-slate-200"}`}>
                <strong className="block text-sm text-slate-900">{disk.clave}</strong>
                <span className="mt-1 block text-xs text-slate-500">{disk.terminal} · Unidad {disk.unidad || "sin asignar"}</span>
              </button>)}
            {kind === "Unidad" && filteredUnits.map((unit) =>
              <button key={unit.id} type="button" onClick={() => { setSelectedUnitId(unit.id); setSelectedDiskId(""); setSelectedTrayId(""); }} className={`min-h-14 rounded-xl border p-3 text-left ${selectedUnitId === unit.id ? "border-blue-700 bg-blue-50" : "border-slate-200"}`}>
                <strong className="block text-sm text-slate-900">{unit.clave}</strong>
                <span className="mt-1 block text-xs text-slate-500">{unit.terminalNombre || "Sin terminal"} · {unit.nombre}</span>
              </button>)}
            {kind === "Bandeja" && filteredTrays.map((tray) =>
              <button key={tray.id} type="button" onClick={() => { setSelectedTrayId(tray.id); setSelectedDiskId(""); setSelectedUnitId(""); }} className={`min-h-14 rounded-xl border p-3 text-left ${selectedTrayId === tray.id ? "border-blue-700 bg-blue-50" : "border-slate-200"}`}>
                <strong className="block text-sm text-slate-900">{tray.codigoQr}</strong>
                <span className="mt-1 block text-xs text-slate-500">{tray.unidad || "Sin unidad"} · Bandeja {tray.posicion}</span>
              </button>)}
            {normalizedQuery.length > 0 && !visibleResultCount && <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-600 sm:col-span-2">No encontramos coincidencias. Revisa la clave o intenta con serie, unidad o terminal.</p>}
          </div>
        )}
      </section>

      {selectedContext && (
        <section className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-800">Activo seleccionado</p>
          <h2 className="mt-1 text-xl font-bold text-slate-950">{selectedContext.title}</h2>
          <p className="mt-1 text-sm text-slate-600">{selectedContext.detail}</p>
          <p className="mt-4 text-xs font-semibold text-slate-600">Selecciona qué vas a hacer:</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {actions.filter((action) => action.enabled).map((action) =>
              <Link key={action.label} to={action.to} className="min-h-16 rounded-xl border border-slate-200 bg-white p-4 hover:border-blue-400">
                <p className="font-bold text-slate-950">{action.label}</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">{action.detail}</p>
              </Link>)}
          </div>
        </section>
      )}

      <p className="mt-4 text-center text-xs text-slate-500">
        Sesión: {user?.nombre ?? user?.username} · {user?.terminalNombre || "Terminal no mostrada"}
      </p>
    </div>
  );
}
