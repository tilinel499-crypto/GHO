import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import AssetPhotoGallery from "../../components/common/AssetPhotoGallery";
import OperationalCommentsPanel from "../../components/common/OperationalCommentsPanel";
import Button from "../../components/ui/Button";
import { useOperations, type ReviewRecord } from "../../context/OperationsContext";
import { fetchDisks, fetchReviews } from "../../services/api";
import { downloadReportCsv } from "../../utils/reportCsv";

function TechnicalReportsPage() {
  const { user } = useAuth();
  const isManager = user?.rol === "Gerente";
  const { data, setData } = useOperations();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [terminal, setTerminal] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([fetchDisks(), fetchReviews()])
      .then(([disks, reviews]) => {
        if (!active) return;
        setData((current) => ({ ...current, discos: disks, revisiones: reviews }));
        setError("");
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los reportes técnicos.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [setData]);

  const invalidDateRange = Boolean(fromDate && toDate && fromDate > toDate);
  const terminals = useMemo(() => [...new Set(data.discos.map((disk) => disk.terminal).filter(Boolean))]
    .sort((first, second) => first.localeCompare(second, "es-MX")), [data.discos]);
  const reports = useMemo(() => data.revisiones
    .filter((review) => {
      const disk = data.discos.find((item) => item.id === review.discoId);
      return !invalidDateRange
        && (!terminal || disk?.terminal === terminal)
        && (!fromDate || review.fecha >= fromDate)
        && (!toDate || review.fecha <= toDate)
        && `${review.id} ${disk?.clave ?? ""} ${disk?.terminal ?? ""} ${review.responsable} ${review.resultado}`.toLocaleLowerCase("es-MX").includes(search.trim().toLocaleLowerCase("es-MX"));
    })
    .sort((first, second) => second.fecha.localeCompare(first.fecha)), [data.discos, data.revisiones, fromDate, invalidDateRange, search, terminal, toDate]);
  const selected: ReviewRecord | undefined = reports.find((review) => review.id === selectedId) ?? reports[0];
  const selectedDisk = selected ? data.discos.find((disk) => disk.id === selected.discoId) : undefined;

  function exportReports() {
    downloadReportCsv(
      `reportes-tecnicos-${fromDate || "inicio"}-${toDate || "hoy"}.csv`,
      ["Folio", "Fecha", "Disco", "Terminal", "Responsable", "Resultado", "Observaciones", "SMART", "Temperatura C", "Sectores dañados", "Horas de uso"],
      reports.map((review) => {
        const disk = data.discos.find((item) => item.id === review.discoId);
        const measurements = review.medicionesDespues;
        return [
          review.id,
          review.fecha,
          disk?.clave,
          disk?.terminal,
          review.responsable,
          review.resultado,
          review.observaciones,
          measurements?.smart,
          measurements?.temperaturaC,
          measurements?.sectoresDanados,
          measurements?.horasUso,
        ];
      }),
    );
  }

  return <div className="mx-auto max-w-7xl">
    <header className="no-print mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">Reportes · evidencia técnica</p><h1 className="mt-2 text-3xl font-bold text-slate-950">Reportes técnicos</h1><p className="mt-2 text-sm text-slate-500">Consulta e imprime el historial de revisiones con mediciones, responsable, observaciones y evidencia adjunta.</p></div>
      <div className="flex flex-wrap gap-2">
        {reports.length > 0 && <Button type="button" onClick={exportReports}>Exportar resultados CSV</Button>}
        {selected && <Button type="button" onClick={() => window.print()}>Imprimir / Guardar PDF</Button>}
      </div>
    </header>

    {error && <div role="alert" className="no-print mb-5 border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
    <div className="mb-5 grid gap-5 lg:grid-cols-[20rem_1fr]">
      <section className="no-print border-y border-slate-200 bg-white">
        <div className="space-y-3 border-b border-slate-200 p-4">
          <label className="block text-xs font-semibold text-slate-600">Buscar revisión<input className="input mt-1" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Folio, disco o responsable" /></label>
          <label className="block text-xs font-semibold text-slate-600">Terminal<select className="input mt-1" value={terminal} onChange={(event) => setTerminal(event.target.value)}><option value="">Todas las terminales</option>{terminals.map((item) => <option key={item}>{item}</option>)}</select></label>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-semibold text-slate-600">Desde<input className="input mt-1" type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} /></label>
            <label className="text-xs font-semibold text-slate-600">Hasta<input className="input mt-1" type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} /></label>
          </div>
          <p className="text-[11px] text-slate-500" aria-live="polite">{invalidDateRange ? "La fecha inicial debe ser anterior o igual a la fecha final." : `${reports.length} revisiones en el periodo`}</p>
        </div>
        {loading ? <p className="p-5 text-sm text-slate-500">Cargando historial del servidor…</p>
          : reports.length ? <div className="max-h-[70vh] overflow-y-auto divide-y divide-slate-100">{reports.map((review) => {
            const disk = data.discos.find((item) => item.id === review.discoId);
            return <button key={review.id} type="button" className={`block w-full px-4 py-3 text-left hover:bg-slate-50 ${selected?.id === review.id ? "bg-blue-50" : ""}`} onClick={() => setSelectedId(review.id)}><span className="block text-sm font-bold text-slate-900">{disk?.clave ?? `Disco ${review.discoId}`} · {review.resultado}</span><span className="mt-1 block text-xs text-slate-500">{review.fecha} · {review.responsable}</span></button>;
          })}</div> : <p className="p-5 text-sm text-slate-500">No hay revisiones que coincidan con la búsqueda.</p>}
      </section>

      {selected ? <article className="border-y border-slate-200 bg-white p-5">
        <header className="border-b border-slate-200 pb-4"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Reporte de servicio · #{selected.id}</p><h2 className="mt-1 text-2xl font-bold text-slate-950">{selectedDisk?.clave ?? "Disco no encontrado"}</h2><p className="mt-1 text-sm text-slate-500">{selectedDisk?.marca} {selectedDisk?.modelo} · Serie {selectedDisk?.numeroSerie || "No registrada"}</p></header>
        <section className="grid gap-4 border-b border-slate-200 py-4 sm:grid-cols-2 lg:grid-cols-4">
          <Info label="Fecha de revisión" value={selected.fecha} />
          <Info label="Resultado" value={selected.resultado} />
          <Info label="Responsable" value={selected.responsable} />
          <Info label="Próxima revisión" value={selectedDisk?.proximaRevision || "No programada"} />
          <Info label="Terminal" value={selectedDisk?.terminal || "Sin terminal"} />
          <Info label="Unidad" value={selectedDisk?.unidad || "Sin asignar"} />
          <Info label="Grabador / bahía" value={`${selectedDisk?.dvr || "Sin grabador"} / ${selectedDisk?.bahia || "Sin bahía"}`} />
          <Info label="Periodo registrado" value={selected.periodoDias ? `${selected.periodoDias} días` : "No registrado"} />
        </section>
        <section className="grid gap-4 border-b border-slate-200 py-4 sm:grid-cols-2">
          <Measurement title="Mediciones anteriores" values={selected.medicionesAntes} />
          <Measurement title="Mediciones registradas" values={selected.medicionesDespues} />
        </section>
        <section className="border-b border-slate-200 py-4"><h3 className="text-sm font-bold text-slate-900">Hallazgos y acciones</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{selected.observaciones || "Sin observaciones registradas."}</p></section>
        {(selected.incidenciaId || selected.ordenTrabajoId) && <section className="border-b border-slate-200 py-4"><h3 className="text-sm font-bold text-slate-900">Seguimiento generado</h3><div className="mt-2 flex flex-wrap gap-4 text-sm">{selected.incidenciaId && (isManager ? <span>Incidencia #{selected.incidenciaId}</span> : <Link className="font-semibold text-blue-700 underline" to="/incidencias">Incidencia #{selected.incidenciaId}</Link>)}{selected.ordenTrabajoId && (isManager ? <span>Orden de trabajo #{selected.ordenTrabajoId}</span> : <Link className="font-semibold text-blue-700 underline" to="/ordenes">Orden de trabajo #{selected.ordenTrabajoId}</Link>)}</div></section>}
        <p className="border-b border-slate-200 py-3 text-xs leading-5 text-slate-500">Este reporte conserva los datos capturados durante la revisión. Las mediciones no sustituyen el diagnóstico del técnico.</p>
        {!isManager && <div className="pt-4"><h3 className="mb-2 text-sm font-bold text-slate-900">Evidencia adjunta</h3><AssetPhotoGallery assetId={`review:${selected.id}`} assetLabel={`revisión ${selected.id}`} /></div>}
        {!isManager && <OperationalCommentsPanel key={`REVISION:${selected.id}`} tipo="REVISION" id={String(selected.id)} />}
      </article> : <div className="grid min-h-48 place-items-center border-y border-slate-200 bg-white p-6 text-center text-sm text-slate-500">{loading ? "Cargando…" : "Selecciona un reporte para consultar sus detalles."}{!isManager && <Link className="ml-1 font-semibold text-blue-700 underline" to="/revisiones/nueva">Registrar revisión</Link>}</div>}
    </div>
  </div>;
}

function Info({ label, value }: { label: string; value: string }) {
  return <div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</p><p className="mt-1 text-sm font-semibold text-slate-800">{value}</p></div>;
}

function Measurement({ title, values }: { title: string; values?: ReviewRecord["medicionesAntes"] }) {
  if (!values) return <div><h3 className="text-sm font-bold text-slate-900">{title}</h3><p className="mt-2 text-sm text-slate-500">Mediciones no disponibles en este registro.</p></div>;
  return <div><h3 className="text-sm font-bold text-slate-900">{title}</h3><dl className="mt-2 grid grid-cols-2 gap-2 text-sm"><Info label="Temperatura" value={`${values.temperaturaC} °C`} /><Info label="Sectores dañados" value={String(values.sectoresDanados)} /><Info label="Horas de uso" value={values.horasUso.toLocaleString("es-MX")} /><Info label="SMART" value={values.smart} /></dl></div>;
}

export default TechnicalReportsPage;
