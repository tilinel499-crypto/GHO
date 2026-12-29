import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useOperations } from "../../context/OperationsContext";
import { canSearchAssetsForRole, isRouteAllowedForRole } from "../../config/roleAccess";
import { roleWorkspaces } from "../../config/roleWorkspace";
import { fetchSupportRequests, type SupportRequestRecord } from "../../services/api";
import { normalizeSearchText } from "../../utils/catalogSearch";

interface SearchResult {
  id: string;
  recordId: string;
  title: string;
  detail: string;
  type: "Terminal" | "Rack" | "Disco" | "DVR / NVR" | "Cámara" | "Incidencia" | "Orden";
  to: string;
}

interface LinkedActivity {
  id: string;
  date: string;
  type: string;
  title: string;
  detail: string;
  to: string;
}

interface LinkedAsset {
  id: string;
  title: string;
  detail: string;
  type: string;
  to: string;
}

function GlobalAssetSearch() {
  const { data } = useOperations();
  const { user } = useAuth();
  const role = user?.rol ?? "";
  const searchesAssets = canSearchAssetsForRole(role);
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<SearchResult | null>(null);
  const [requests, setRequests] = useState<SupportRequestRecord[]>([]);
  const [requestSearchError, setRequestSearchError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const canSearchRequests = isRouteAllowedForRole(role, "/solicitudes");
  const canNavigateTo = (path: string) => isRouteAllowedForRole(role, path.split("?")[0]);
  const roleCommands = (roleWorkspaces[role]?.shortcuts ?? []).map((action) => ({
    title: action.label,
    detail: action.description,
    to: action.to,
    keywords: `${action.label} ${action.description}`,
  }));
  const commands = [
    ...roleCommands,
    { title: "Abrir mi trabajo", detail: "Consultar revisiones, incidencias y órdenes pendientes", to: "/campo", keywords: "trabajo pendientes técnico orden asignacion" },
    { title: "Capturar operación diaria", detail: "Registrar el intercambio de discos D1/D2 de una unidad", to: "/operacion-diaria", keywords: "operacion diaria intercambio d1 d2 unidad bandeja" },
    { title: "Escanear disco", detail: "Abrir lector de QR, código de barras o lector USB", to: "/captura-rapida", keywords: "escanear scanner qr codigo barra" },
    { title: "Registrar disco", detail: "Dar de alta un disco en el inventario", to: "/discos?new=1", keywords: "nuevo alta crear disco" },
    { title: "Registrar revisión", detail: "Capturar una revisión técnica", to: "/revisiones/nueva", keywords: "revision mantenimiento inspeccion" },
    { title: "Reportar incidencia", detail: "Crear una incidencia operativa", to: "/incidencias?new=1", keywords: "incidencia reporte problema" },
    { title: "Registrar movimiento", detail: "Trasladar un disco", to: "/movimientos?new=1", keywords: "movimiento traslado cambio ubicacion" },
    { title: "Ver solicitudes", detail: "Buscar solicitudes y autorizaciones", to: "/solicitudes", keywords: "solicitud autorizacion soporte" },
  ];
  const availableCommands = commands
    .filter((command) => canNavigateTo(command.to))
    .filter((command, index, all) => all.findIndex((item) => item.to === command.to) === index);

  useEffect(() => {
    if (!canSearchRequests) {
      setRequests([]);
      setRequestSearchError("");
      return;
    }

    let active = true;
    fetchSupportRequests().then((items) => {
      if (active) {
        setRequests(items);
        setRequestSearchError("");
      }
    }).catch((error: unknown) => {
      if (active) setRequestSearchError(error instanceof Error ? error.message : "No se pudieron cargar las solicitudes para la búsqueda.");
    });
    return () => { active = false; };
  }, [canSearchRequests]);

  const normalizedQuery = normalizeSearchText(query);
  const matchingCommands = availableCommands.filter((command) => normalizedQuery.length < 2
    ? true
    : normalizeSearchText(`${command.title} ${command.detail} ${command.keywords}`).includes(normalizedQuery))
    .slice(0, normalizedQuery.length < 2 ? 4 : 6);
  const matchingRequests = normalizedQuery.length < 2 ? [] : requests.filter((request) =>
    normalizeSearchText(`${request.folio} ${request.titulo} ${request.discoClave} ${request.terminal} ${request.estado}`)
      .includes(normalizedQuery)).slice(0, 5);
  const results = useMemo(() => {
    const term = normalizeSearchText(query);
    if (term.length < 2) return [];
    const all: SearchResult[] = [
      ...data.terminales.map((terminal) => ({ id: `terminal-${terminal.id}`, recordId: terminal.id, title: terminal.nombre, detail: `${terminal.region} · terminal`, type: "Terminal" as const, to: "/terminales" })),
      ...data.racks.map((rack) => ({ id: `rack-${rack.id}`, recordId: rack.id, title: rack.nombre, detail: `${rack.terminal} · ${rack.edificio} · ${rack.cuarto}`, type: "Rack" as const, to: `/activos?rack=${encodeURIComponent(rack.id)}` })),
      ...data.discos.map((disk) => ({ id: `disk-${disk.id}`, recordId: disk.id, title: disk.clave, detail: `${disk.numeroSerie} · Unidad ${disk.unidad || "sin asignar"} · ${disk.terminal} · ${disk.dvr} · ${disk.bahia} · ${disk.estado}`, type: "Disco" as const, to: `/discos?disk=${encodeURIComponent(disk.id)}` })),
      ...data.grabadores.map((recorder) => ({ id: `recorder-${recorder.id}`, recordId: recorder.id, title: recorder.id, detail: `${recorder.tipo} · ${recorder.terminal} · ${recorder.modelo}`, type: "DVR / NVR" as const, to: `/activos?recorder=${encodeURIComponent(recorder.id)}` })),
      ...data.camaras.map((camera) => ({ id: `camera-${camera.id}`, recordId: camera.id, title: camera.id, detail: `${camera.terminal} · ${camera.ubicacion} · ${camera.estado}`, type: "Cámara" as const, to: `/activos?camera=${encodeURIComponent(camera.id)}` })),
      ...data.incidencias.map((incident) => ({ id: `incident-${incident.id}`, recordId: incident.id, title: incident.id, detail: `${incident.tipo} · ${incident.estado} · ${incident.responsable}`, type: "Incidencia" as const, to: `/incidencias?incidencia=${encodeURIComponent(incident.id)}` })),
      ...data.ordenesTrabajo.map((order) => ({ id: `order-${order.id}`, recordId: order.id, title: order.id, detail: `${order.titulo} · ${order.terminal} · ${order.estado}`, type: "Orden" as const, to: `/ordenes?orden=${encodeURIComponent(order.id)}` })),
    ];
    return all
      .filter((item) => canNavigateTo(item.to))
      .filter((item) => normalizeSearchText(`${item.title} ${item.detail} ${item.type}`).includes(term))
      .slice(0, 8);
  }, [data, query, role]);

  const relatedDisks = useMemo(() => {
    if (!selected) return [];
    switch (selected.type) {
      case "Disco":
        return data.discos.filter((disk) => disk.id === selected.recordId);
      case "Terminal":
        return data.discos.filter((disk) => disk.terminal === selected.title);
      case "Rack":
        return data.discos.filter((disk) => disk.rack === selected.title);
      case "DVR / NVR":
        return data.discos.filter((disk) => disk.dvr === selected.recordId || data.grabadores.find((recorder) => recorder.id === selected.recordId)?.discos.includes(disk.id));
      case "Cámara": {
        const recorderId = data.camaras.find((camera) => camera.id === selected.recordId)?.grabadorId;
        return data.discos.filter((disk) => disk.dvr === recorderId);
      }
      case "Incidencia": {
        const incident = data.incidencias.find((item) => item.id === selected.recordId);
        return data.discos.filter((disk) => disk.id === incident?.discoId);
      }
      case "Orden": {
        const order = data.ordenesTrabajo.find((item) => item.id === selected.recordId);
        return data.discos.filter((disk) => disk.clave === order?.activo);
      }
    }
  }, [data.camaras, data.discos, data.grabadores, data.incidencias, data.ordenesTrabajo, selected]);

  const relatedTerminals = useMemo(() => {
    const names = new Set(relatedDisks.map((disk) => disk.terminal).filter(Boolean));
    if (!selected) return names;
    if (selected.type === "Terminal") names.add(selected.title);
    if (selected.type === "Rack") {
      const rack = data.racks.find((item) => item.id === selected.recordId);
      if (rack) names.add(rack.terminal);
    }
    if (selected.type === "DVR / NVR") {
      const recorder = data.grabadores.find((item) => item.id === selected.recordId);
      if (recorder) names.add(recorder.terminal);
    }
    if (selected.type === "Cámara") {
      const camera = data.camaras.find((item) => item.id === selected.recordId);
      if (camera) names.add(camera.terminal);
    }
    if (selected.type === "Orden") {
      const order = data.ordenesTrabajo.find((item) => item.id === selected.recordId);
      if (order) names.add(order.terminal);
    }
    return names;
  }, [data.camaras, data.grabadores, data.ordenesTrabajo, data.racks, relatedDisks, selected]);

  const linkedAssets = useMemo(() => {
    const rackIds = new Set(data.racks.filter((rack) => relatedTerminals.has(rack.terminal) || (selected?.type === "Rack" && rack.id === selected.recordId)).map((rack) => rack.id));
    const recorderIds = new Set(data.grabadores.filter((recorder) => relatedTerminals.has(recorder.terminal) || (selected?.type === "DVR / NVR" && recorder.id === selected.recordId) || data.racks.some((rack) => rackIds.has(rack.id) && rack.grabadores.includes(recorder.id))).map((recorder) => recorder.id));
    return [
      ...data.racks.filter((rack) => rackIds.has(rack.id)).map((rack) => ({ id: `rack-${rack.id}`, title: rack.nombre, detail: `${rack.terminal} · ${rack.edificio} · ${rack.cuarto}`, type: "Rack", to: `/activos?rack=${encodeURIComponent(rack.id)}` })),
      ...data.grabadores.filter((recorder) => recorderIds.has(recorder.id)).map((recorder) => ({ id: `recorder-${recorder.id}`, title: recorder.id, detail: `${recorder.tipo} · ${recorder.modelo} · ${recorder.terminal}`, type: "DVR / NVR", to: `/activos?recorder=${encodeURIComponent(recorder.id)}` })),
      ...data.camaras.filter((camera) => relatedTerminals.has(camera.terminal) || recorderIds.has(camera.grabadorId)).map((camera) => ({ id: `camera-${camera.id}`, title: camera.id, detail: `${camera.estado} · ${camera.ubicacion} · ${camera.grabadorId}`, type: "Cámara", to: `/activos?camera=${encodeURIComponent(camera.id)}` })),
      ...data.activosInfraestructura.filter((asset) => relatedTerminals.has(asset.terminal)).map((asset) => ({ id: `infrastructure-${asset.id}`, title: asset.nombre, detail: `${asset.tipo} · ${asset.estado} · ${asset.ubicacion}`, type: "Infraestructura", to: "/activos" })),
    ] satisfies LinkedAsset[];
  }, [data.activosInfraestructura, data.camaras, data.grabadores, data.racks, relatedTerminals, selected]);

  const linkedActivity = useMemo(() => {
    const diskIds = new Set(relatedDisks.map((disk) => disk.id));
    const diskKeys = new Set(relatedDisks.map((disk) => disk.clave));
    const activity: LinkedActivity[] = [
      ...data.revisiones.filter((review) => diskIds.has(review.discoId)).map((review) => ({ id: `review-${review.id}`, date: review.fecha, type: "Revisión", title: `${review.resultado} · ${review.responsable}`, detail: review.observaciones, to: "/revisiones" })),
      ...data.incidencias.filter((incident) => diskIds.has(incident.discoId) || (selected?.type === "Incidencia" && incident.id === selected.recordId)).map((incident) => ({ id: `incident-${incident.id}`, date: incident.fecha, type: "Incidencia", title: `${incident.tipo} · ${incident.estado}`, detail: incident.descripcion, to: `/incidencias?incidencia=${encodeURIComponent(incident.id)}` })),
      ...data.ordenesTrabajo.filter((order) => diskKeys.has(order.activo) || relatedTerminals.has(order.terminal) || (selected?.type === "Orden" && order.id === selected.recordId)).map((order) => ({ id: `order-${order.id}`, date: order.fecha, type: "Orden", title: `${order.titulo} · ${order.estado}`, detail: `${order.responsable} · vence ${order.vencimiento}`, to: `/ordenes?orden=${encodeURIComponent(order.id)}` })),
      ...data.movimientos.filter((movement) => diskIds.has(movement.discoId)).map((movement) => ({ id: `movement-${movement.id}`, date: movement.fecha, type: "Movimiento", title: "Cambio de ubicación", detail: `${movement.antes} → ${movement.ahora} · ${movement.responsable}`, to: "/movimientos" })),
      ...data.historial.filter((event) => diskIds.has(event.discoId)).map((event) => ({ id: `event-${event.id}`, date: event.fecha, type: event.accion, title: event.accion, detail: `${event.usuario} · ${event.descripcion}`, to: "/trazabilidad" })),
    ];
    return activity.sort((first, second) => second.date.localeCompare(first.date)).slice(0, 8);
  }, [data.historial, data.incidencias, data.movimientos, data.ordenesTrabajo, data.revisiones, relatedDisks, relatedTerminals, selected]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  function openCommand(path: string) {
    setOpen(false);
    setQuery("");
    navigate(path);
  }

  return <div className="relative w-full max-w-sm">
    <label className="sr-only" htmlFor="global-asset-search">{searchesAssets ? "Buscar activos, sitios, trabajos y acciones" : "Buscar herramientas de tu espacio"}</label>
    <div className="flex min-h-11 items-center gap-2 border border-slate-200 bg-white px-3 py-2 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100">
      <span className="text-slate-400" aria-hidden="true">⌕</span>
      <input ref={inputRef} id="global-asset-search" enterKeyHint="search" className="min-h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400" placeholder={searchesAssets ? "Buscar discos, trabajos o acciones · Ctrl K" : "Buscar herramientas de tu espacio · Ctrl K"} value={query} onChange={(event) => { setQuery(event.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={(event) => { if (event.key === "Escape") { setOpen(false); setSelected(null); } }} />
      {query && <button type="button" className="min-h-10 px-2 text-xs text-slate-500" onClick={() => { setQuery(""); setOpen(false); }} aria-label="Limpiar búsqueda">Limpiar</button>}
    </div>
    {open && <>
      <button type="button" className="fixed inset-0 z-20 cursor-default" aria-label="Cerrar resultados" onClick={() => setOpen(false)} />
      <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-[65vh] overflow-y-auto border border-slate-200 bg-white shadow-xl" role="listbox" aria-label="Resultados globales">
        {matchingCommands.length > 0 && <section className="border-b border-slate-200">
          <p className="px-4 pt-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">{normalizedQuery.length < 2 ? "Acciones rápidas" : "Acciones"}</p>
          {matchingCommands.map((command) => <button key={command.to} type="button" role="option" aria-selected="false" onClick={() => openCommand(command.to)} className="block w-full px-4 py-2 text-left hover:bg-blue-50"><strong className="block text-sm text-slate-900">{command.title}</strong><span className="mt-0.5 block text-xs text-slate-500">{command.detail}</span></button>)}
        </section>}
        {results.length > 0 && <section className="border-b border-slate-200">
          <p className="px-4 pt-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Registros</p>
          {results.map((result) => <button key={result.id} type="button" role="option" aria-selected="false" onClick={() => { setSelected(result); setOpen(false); setQuery(""); }} className="block w-full border-b border-slate-100 px-4 py-3 text-left last:border-0 hover:bg-slate-50"><span className="flex items-center justify-between gap-3"><strong className="truncate text-sm text-slate-900">{result.title}</strong><span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-blue-700">{result.type}</span></span><span className="mt-1 block truncate text-xs text-slate-500">{result.detail}</span></button>)}
        </section>}
        {canSearchRequests && matchingRequests.length > 0 && <section className="border-b border-slate-200">
          <p className="px-4 pt-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Solicitudes</p>
          {matchingRequests.map((request) => <Link key={request.id} role="option" aria-selected="false" to={`/solicitudes?solicitud=${request.id}`} onClick={() => { setOpen(false); setQuery(""); }} className="block border-b border-slate-100 px-4 py-3 last:border-0 hover:bg-slate-50"><span className="flex items-center justify-between gap-2"><strong className="text-sm text-slate-900">{request.folio} · {request.titulo}</strong><span className="shrink-0 text-[10px] font-bold uppercase text-blue-700">{request.estado.replaceAll("_", " ")}</span></span><span className="mt-1 block text-xs text-slate-500">{request.discoClave} · {request.terminal}</span></Link>)}
        </section>}
        {requestSearchError && <p role="status" className="border-b border-slate-100 px-4 py-2 text-xs text-amber-800">No se cargaron solicitudes para esta búsqueda: {requestSearchError}</p>}
        {results.length === 0 && matchingCommands.length === 0 && matchingRequests.length === 0 && normalizedQuery.length >= 2 && <p className="px-4 py-5 text-sm text-slate-500">No hay resultados para “{query}”.</p>}
        <p className="border-t border-slate-100 px-4 py-2 text-[10px] text-slate-400">Ctrl+K buscar · Ctrl+Enter guardar · Esc cerrar</p>
      </div>
    </>}
    {selected && <div className="fixed inset-0 z-50 bg-slate-950/45" role="presentation">
      <button type="button" className="absolute inset-0 h-full w-full cursor-default" aria-label="Cerrar ficha rápida" onClick={() => setSelected(null)} />
      <aside className="relative ml-auto flex h-full w-full max-w-2xl flex-col overflow-y-auto bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="quick-panel-title">
        <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-4 py-4 sm:px-6 sm:py-5">
          <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-blue-700">Consulta relacionada · {selected.type}</p><h2 id="quick-panel-title" className="mt-2 truncate text-xl font-bold text-slate-950">{selected.title}</h2><p className="mt-1 text-sm text-slate-500">{selected.detail}</p></div>
          <button type="button" className="min-h-11 shrink-0 border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50" aria-label="Cerrar ficha rápida" onClick={() => setSelected(null)}>Cerrar</button>
        </header>
        <div className="space-y-7 p-4 sm:p-6">
          {linkedAssets.length > 0 && <section>
            <div><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Equipos del sitio</p><p className="mt-1 text-sm text-slate-600">Infraestructura conectada con esta terminal o activo.</p></div>
            <div className="mt-3 divide-y divide-slate-200 border-y border-slate-200">{linkedAssets.map((asset) => <Link key={asset.id} to={asset.to} onClick={() => setSelected(null)} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-slate-50"><span><strong className="text-sm text-slate-900">{asset.title}</strong><span className="mt-1 block text-xs text-slate-500">{asset.detail}</span></span><span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">{asset.type}</span></Link>)}</div>
          </section>}
          <section>
            <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Discos relacionados</p><p className="mt-1 text-sm text-slate-600">{relatedDisks.length ? `${relatedDisks.length} registro(s) vinculados` : "No hay discos vinculados a este registro."}</p></div>{relatedDisks[0] && <Link className="text-sm font-semibold text-blue-700 hover:underline" to={`/discos?disk=${encodeURIComponent(relatedDisks[0].id)}`} onClick={() => setSelected(null)}>Abrir ficha completa</Link>}</div>
            {relatedDisks.length > 0 && <div className="mt-4 divide-y divide-slate-200 border-y border-slate-200">{relatedDisks.map((disk) => <div key={disk.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-semibold text-slate-900">{disk.clave} · {disk.estado}</p><p className="mt-1 text-xs text-slate-500">{disk.terminal} · {disk.unidad || "Sin unidad"} · {disk.dvr || "Sin grabador"} · {disk.bahia || "Sin bahía"}</p></div><span className="text-xs text-slate-600">SMART {disk.smart} · {disk.temperaturaC} °C</span></div>)}</div>}
          </section>
          {relatedDisks[0] && <section>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Accesos de operación</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {canNavigateTo("/revisiones/nueva") && <Link className="border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50" to={`/revisiones/nueva?disk=${encodeURIComponent(relatedDisks[0].id)}`} onClick={() => setSelected(null)}>Registrar revisión</Link>}
              {canNavigateTo("/incidencias") && <Link className="border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50" to={`/incidencias?new=1&disk=${encodeURIComponent(relatedDisks[0].id)}`} onClick={() => setSelected(null)}>Reportar incidencia</Link>}
              {canNavigateTo("/ordenes") && <Link className="border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50" to={`/ordenes?new=1&disk=${encodeURIComponent(relatedDisks[0].id)}`} onClick={() => setSelected(null)}>Crear orden</Link>}
            </div>
          </section>}
          <section>
            <div className="flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Actividad conectada</p><h3 className="mt-1 text-lg font-bold text-slate-900">Historial reciente</h3></div><span className="text-xs text-slate-500">{linkedActivity.length} evento(s)</span></div>
            {linkedActivity.length ? <div className="mt-3 divide-y divide-slate-200 border-y border-slate-200">{linkedActivity.map((activity) => <Link key={activity.id} to={activity.to} onClick={() => setSelected(null)} className="block py-3 hover:bg-slate-50"><span className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm text-slate-900">{activity.title}</strong><span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">{activity.type}</span></span><span className="mt-1 block text-xs leading-5 text-slate-600">{activity.detail}</span><span className="mt-1 block text-[10px] text-slate-400">{activity.date}</span></Link>)}</div> : <p className="mt-3 border-y border-slate-200 py-5 text-sm text-slate-500">Aún no hay revisiones, incidencias, órdenes o movimientos vinculados.</p>}
          </section>
          <Link className="inline-flex w-fit items-center gap-2 text-sm font-semibold text-blue-700 hover:underline" to={selected.to} onClick={() => setSelected(null)}>Ir al módulo {selected.type.toLocaleLowerCase("es-MX")} <span aria-hidden="true">→</span></Link>
        </div>
      </aside>
    </div>}
  </div>;
}

export default GlobalAssetSearch;
