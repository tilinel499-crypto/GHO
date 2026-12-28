import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import {
  assignTerminalRegion,
  approveTerminalRequest,
  createRegion,
  createTerminalRequest,
  fetchRegions,
  fetchTerminalDirectory,
  fetchTerminalProfile,
  fetchTerminalRequests,
  rejectTerminalRequest,
  type TerminalProfileRecord,
  type TerminalRecord,
  type TerminalRequestRecord,
  type RegionRecord,
} from "../../services/api";
import { useAuth } from "../../context/AuthContext";

const emptyRequest = { nombre: "", codigo: "", ubicacion: "" };
const emptyRegion = { codigo: "", nombre: "" };

export default function TerminalManagementPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const requestedTerminalId = searchParams.get("terminal");
  const isAdministrator = user?.rol === "Administrador";
  const isManager = user?.rol === "Jefe";
  const [terminals, setTerminals] = useState<TerminalRecord[]>([]);
  const [requests, setRequests] = useState<TerminalRequestRecord[]>([]);
  const [regions, setRegions] = useState<RegionRecord[]>([]);
  const [profile, setProfile] = useState<TerminalProfileRecord | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [draft, setDraft] = useState(emptyRequest);
  const [regionDraft, setRegionDraft] = useState(emptyRegion);
  const [regionAssignments, setRegionAssignments] = useState<Record<string, string>>({});
  const [approvalRegionDrafts, setApprovalRegionDrafts] = useState<Record<number, string>>({});
  const [logo, setLogo] = useState<File | null>(null);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadDirectory() {
    const [directory, terminalRequests, availableRegions] = await Promise.all([
      fetchTerminalDirectory(),
      fetchTerminalRequests(),
      isAdministrator ? fetchRegions() : Promise.resolve([]),
    ]);
    setTerminals(directory);
    setRequests(terminalRequests);
    setRegions(availableRegions);
    setRegionAssignments(Object.fromEntries(directory.map((terminal) => [
      terminal.id,
      terminal.regionId == null ? "" : String(terminal.regionId),
    ])));
    setApprovalRegionDrafts((current) => Object.fromEntries(terminalRequests
      .filter((request) => request.estado === "PENDIENTE")
      .map((request) => [request.id, current[request.id] ?? String(availableRegions[0]?.id ?? "")])));
    setSelectedId(requestedTerminalId && directory.some((terminal) => String(terminal.id) === requestedTerminalId)
      ? requestedTerminalId
      : directory[0] ? String(directory[0].id) : "");
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchTerminalDirectory(),
      fetchTerminalRequests(),
      isAdministrator ? fetchRegions() : Promise.resolve([]),
    ])
      .then(([directory, terminalRequests, availableRegions]) => {
        if (!active) return;
        setTerminals(directory);
        setRequests(terminalRequests);
        setRegions(availableRegions);
        setRegionAssignments(Object.fromEntries(directory.map((terminal) => [
          terminal.id,
          terminal.regionId == null ? "" : String(terminal.regionId),
        ])));
        setApprovalRegionDrafts(Object.fromEntries(terminalRequests
          .filter((request) => request.estado === "PENDIENTE")
          .map((request) => [request.id, String(availableRegions[0]?.id ?? "")])));
        setSelectedId(requestedTerminalId && directory.some((terminal) => String(terminal.id) === requestedTerminalId)
          ? requestedTerminalId
          : directory[0] ? String(directory[0].id) : "");
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "No se pudieron cargar las terminales.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [isAdministrator, requestedTerminalId]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    fetchTerminalProfile(selectedId)
      .then((result) => { if (active) setProfile(result); })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "No se pudo cargar el perfil de terminal.");
      });
    return () => { active = false; };
  }, [selectedId]);

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);
    const form = new FormData();
    form.set("nombre", draft.nombre.trim());
    form.set("codigo", draft.codigo.trim().toUpperCase());
    if (draft.ubicacion.trim()) form.set("ubicacion", draft.ubicacion.trim());
    if (logo) form.set("logo", logo);
    try {
      await createTerminalRequest(form);
      setDraft(emptyRequest);
      setLogo(null);
      await loadDirectory();
      setNotice("Solicitud enviada. La terminal quedará pendiente hasta que Administración la apruebe.");
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "No se pudo enviar la solicitud.");
    } finally {
      setSaving(false);
    }
  }

  async function approve(requestId: number) {
    const regionId = approvalRegionDrafts[requestId];
    if (!regionId) {
      setError("Crea una región y selecciónala antes de aprobar la terminal.");
      return;
    }
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const terminal = await approveTerminalRequest(requestId, Number(regionId));
      await loadDirectory();
      setSelectedId(String(terminal.id));
      setNotice(`Terminal ${terminal.nombre} aprobada y asignada al Jefe solicitante.`);
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "No se pudo aprobar la solicitud.");
    } finally {
      setSaving(false);
    }
  }

  async function submitRegion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const created = await createRegion({
        codigo: regionDraft.codigo.trim().toUpperCase(),
        nombre: regionDraft.nombre.trim(),
      });
      setRegions((current) => [...current, created].sort((a, b) => a.nombre.localeCompare(b.nombre, "es")));
      setRegionDraft(emptyRegion);
      setApprovalRegionDrafts((current) => Object.fromEntries(Object.entries(current)
        .map(([id, value]) => [id, value || String(created.id)])));
      setNotice(`Región ${created.nombre} creada.`);
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "No se pudo crear la región.");
    } finally {
      setSaving(false);
    }
  }

  async function saveRegion(terminalId: string) {
    const regionId = regionAssignments[terminalId];
    if (!regionId) {
      setError("Selecciona una región para continuar.");
      return;
    }
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const terminal = await assignTerminalRegion(terminalId, Number(regionId));
      setTerminals((current) => current.map((item) => item.id === terminal.id ? terminal : item));
      setNotice(`La terminal ${terminal.nombre} quedó asignada a ${terminal.regionNombre}.`);
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "No se pudo asignar la región.");
    } finally {
      setSaving(false);
    }
  }

  async function reject(requestId: number) {
    if (!rejectionReason.trim()) {
      setError("Escribe el motivo del rechazo para que el Jefe pueda corregir la solicitud.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await rejectTerminalRequest(requestId, rejectionReason.trim());
      await loadDirectory();
      setRejectingId(null);
      setRejectionReason("");
      setNotice("Solicitud rechazada. El motivo quedó registrado.");
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "No se pudo rechazar la solicitud.");
    } finally {
      setSaving(false);
    }
  }

  if (!isAdministrator && !isManager) {
    return <p role="alert" className="mx-auto max-w-3xl p-6">Esta vista está disponible para Administración y Jefes de terminal.</p>;
  }

  const pendingRequests = requests.filter((request) => request.estado === "PENDIENTE");
  const selectedTerminal = terminals.find((terminal) => String(terminal.id) === selectedId);
  const activeProfile = profile?.terminal.id === selectedId ? profile : null;

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Operación nacional</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-950">Terminales</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600">
          Consulta el equipo, los roles y las actividades por terminal. Las nuevas terminales se activan solo después de la revisión de Administración.
        </p>
      </header>

      {error && <p role="alert" className="border-l-4 border-rose-500 bg-rose-50 px-4 py-3 text-sm text-rose-900">{error}</p>}
      {notice && <p role="status" className="border-l-4 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{notice}</p>}

      {isManager && <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
        <form onSubmit={submitRequest} className="space-y-4 border-y border-slate-200 bg-white p-5">
          <div>
            <h2 className="text-lg font-bold">Solicitar una terminal</h2>
            <p className="mt-1 text-sm text-slate-600">La solicitud se enviará a Administración. Tu cuenta quedará a cargo de la terminal al aprobarse.</p>
          </div>
          <label className="block text-sm font-semibold">Nombre de la terminal
            <input className="input mt-1" required maxLength={150} value={draft.nombre}
              onChange={(event) => setDraft({ ...draft, nombre: event.target.value })} />
          </label>
          <label className="block text-sm font-semibold">Código único
            <input className="input mt-1 uppercase" required minLength={2} maxLength={10} pattern="[A-Za-z0-9]{2,10}"
              value={draft.codigo} onChange={(event) => setDraft({ ...draft, codigo: event.target.value.toUpperCase() })} />
            <span className="mt-1 block text-xs font-normal text-slate-500">De 2 a 10 letras o números; se usará para identificar la terminal.</span>
          </label>
          <label className="block text-sm font-semibold">Ubicación
            <input className="input mt-1" maxLength={200} value={draft.ubicacion}
              onChange={(event) => setDraft({ ...draft, ubicacion: event.target.value })} placeholder="Ciudad, estado" />
          </label>
          <label className="block text-sm font-semibold">Imagen de identificación (opcional)
            <input className="input mt-1" type="file" accept="image/png,image/jpeg"
              onChange={(event) => setLogo(event.target.files?.[0] ?? null)} />
            <span className="mt-1 block text-xs font-normal text-slate-500">PNG o JPG, hasta 2 MB y 2048 × 2048 píxeles.</span>
          </label>
          <button disabled={saving} className="bg-blue-700 px-4 py-3 font-bold text-white disabled:opacity-50">
            {saving ? "Enviando…" : "Enviar solicitud"}
          </button>
        </form>

        <section className="border-y border-slate-200 bg-white">
          <h2 className="border-b border-slate-200 px-5 py-4 font-bold">Mis solicitudes</h2>
          {requests.length === 0 && <p className="p-5 text-sm text-slate-500">Todavía no has solicitado terminales.</p>}
          <ul className="divide-y divide-slate-100">
            {requests.map((request) => <li key={request.id} className="flex gap-3 p-4">
              {request.logoUrl && <img src={request.logoUrl} alt="" className="h-12 w-12 rounded object-cover" />}
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{request.nombreTerminal} <span className="text-slate-500">({request.codigoTerminal})</span></p>
                <p className="text-xs text-slate-500">{request.ubicacion || "Ubicación pendiente"} · {request.estado}</p>
                {request.motivoRevision && <p className="mt-1 text-sm text-rose-700">Motivo: {request.motivoRevision}</p>}
              </div>
            </li>)}
          </ul>
        </section>
      </section>}

      {isAdministrator && <section className="border-y border-slate-200 bg-white">
        <form onSubmit={submitRegion} className="grid gap-3 border-b border-slate-200 p-5 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
          <label className="text-sm font-semibold">Código de región
            <input className="input mt-1 uppercase" required maxLength={20} pattern="[A-Za-z0-9-]+"
              value={regionDraft.codigo} onChange={(event) => setRegionDraft({ ...regionDraft, codigo: event.target.value.toUpperCase() })} />
          </label>
          <label className="text-sm font-semibold">Nombre de región
            <input className="input mt-1" required maxLength={120} value={regionDraft.nombre}
              onChange={(event) => setRegionDraft({ ...regionDraft, nombre: event.target.value })} />
          </label>
          <button disabled={saving} className="bg-blue-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">
            Crear región
          </button>
        </form>
        <div className="flex flex-wrap gap-2 p-5">
          <span className="text-sm font-semibold">Regiones activas:</span>
          {regions.length === 0
            ? <span className="text-sm text-slate-500">Aún no hay regiones; crea una para continuar.</span>
            : regions.map((region) => <span key={region.id} className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">{region.codigo} · {region.nombre}</span>)}
        </div>
      </section>}

      {isAdministrator && <section className="border-y border-slate-200 bg-white">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-200 p-5 sm:flex-row sm:items-center">
          <div><h2 className="text-lg font-bold">Solicitudes de nuevas terminales</h2><p className="text-sm text-slate-500">{pendingRequests.length} pendientes de revisión</p></div>
        </div>
        {pendingRequests.length === 0
          ? <p className="p-5 text-sm text-slate-500">No hay solicitudes pendientes.</p>
          : <ul className="divide-y divide-slate-100">{pendingRequests.map((request) => <li key={request.id} className="grid gap-4 p-5 lg:grid-cols-[1fr_auto]">
            <div className="flex gap-4">
              {request.logoUrl && <img src={request.logoUrl} alt={`Identificador de ${request.nombreTerminal}`} className="h-16 w-16 rounded border object-cover" />}
              <div><h3 className="font-bold">{request.nombreTerminal} <span className="font-normal text-slate-500">· {request.codigoTerminal}</span></h3>
                <p className="mt-1 text-sm text-slate-600">{request.ubicacion || "Ubicación no especificada"} · Solicitó: {request.solicitante}</p>
                <p className="mt-1 text-xs text-slate-500">Recibida {new Date(request.fechaSolicitud).toLocaleString("es-MX")}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs font-semibold text-slate-600">Región
                <select className="input mt-1 min-w-44" value={approvalRegionDrafts[request.id] ?? ""}
                  onChange={(event) => setApprovalRegionDrafts((current) => ({ ...current, [request.id]: event.target.value }))}>
                  <option value="">Selecciona región</option>
                  {regions.map((region) => <option key={region.id} value={region.id}>{region.nombre}</option>)}
                </select>
              </label>
              <button type="button" disabled={saving} onClick={() => void approve(request.id)}
                className="bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Aprobar</button>
              <button type="button" disabled={saving} onClick={() => { setRejectingId(request.id); setRejectionReason(""); }}
                className="border border-rose-300 px-4 py-2 text-sm font-semibold text-rose-800 disabled:opacity-50">Rechazar</button>
            </div>
            {rejectingId === request.id && <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row">
              <input className="input flex-1" required maxLength={500} value={rejectionReason}
                onChange={(event) => setRejectionReason(event.target.value)} placeholder="Motivo para el Jefe solicitante" />
              <button type="button" disabled={saving} onClick={() => void reject(request.id)}
                className="bg-rose-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Confirmar rechazo</button>
              <button type="button" onClick={() => setRejectingId(null)} className="px-3 py-2 text-sm">Cancelar</button>
            </div>}
          </li>)}</ul>}
      </section>}

      <section className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <nav className="border-y border-slate-200 bg-white" aria-label="Terminales disponibles">
          <h2 className="border-b border-slate-200 px-4 py-4 font-bold">Terminales a cargo</h2>
          {terminals.length === 0 && <p className="p-4 text-sm text-slate-500">No hay terminales asignadas.</p>}
          <ul className="divide-y divide-slate-100">
            {terminals.map((terminal) => <li key={terminal.id}>
              <button type="button" onClick={() => setSelectedId(String(terminal.id))}
                className={`flex w-full items-center gap-3 p-4 text-left ${selectedId === String(terminal.id) ? "bg-blue-50" : "hover:bg-slate-50"}`}>
                {terminal.logoUrl
                  ? <img src={terminal.logoUrl} alt="" className="h-10 w-10 rounded object-cover" />
                  : <span aria-hidden="true" className="grid h-10 w-10 place-items-center rounded bg-slate-100 font-bold text-slate-500">{terminal.codigo?.slice(0, 2) ?? "T"}</span>}
                <span className="min-w-0"><strong className="block truncate">{terminal.nombre}</strong><span className="text-xs text-slate-500">{terminal.codigo || "Sin código"} · {terminal.regionNombre || "Sin región"} · {terminal.ubicacion || "Sin ubicación"}</span></span>
              </button>
            </li>)}
          </ul>
        </nav>

        <div className="min-w-0 space-y-6">
          {loading && <p className="p-5 text-sm text-slate-500">Cargando terminales…</p>}
          {selectedTerminal && <section className="border-y border-slate-200 bg-white">
            <div className="flex items-center gap-4 border-b border-slate-200 p-5">
              {selectedTerminal.logoUrl
                ? <img src={selectedTerminal.logoUrl} alt="" className="h-16 w-16 rounded object-cover" />
                : <span aria-hidden="true" className="grid h-16 w-16 place-items-center rounded bg-slate-100 text-xl font-bold text-slate-500">{selectedTerminal.codigo?.slice(0, 2) ?? "T"}</span>}
              <div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Perfil de terminal</p><h2 className="text-xl font-bold">{selectedTerminal.nombre}</h2><p className="text-sm text-slate-600">{selectedTerminal.codigo} · Región {selectedTerminal.regionNombre || "pendiente"} · {selectedTerminal.ubicacion || "Ubicación pendiente"}</p></div>
              {isAdministrator && <div className="ml-auto flex flex-wrap items-end gap-2">
                <label className="text-xs font-semibold text-slate-600">Región de terminal
                  <select className="input mt-1 min-w-44" value={regionAssignments[selectedTerminal.id] ?? ""}
                    onChange={(event) => setRegionAssignments((current) => ({ ...current, [selectedTerminal.id]: event.target.value }))}>
                    <option value="">Sin región</option>
                    {regions.map((region) => <option key={region.id} value={region.id}>{region.nombre}</option>)}
                  </select>
                </label>
                <button type="button" className="border border-blue-700 px-3 py-2 text-sm font-semibold text-blue-800 disabled:opacity-50"
                  disabled={!regionAssignments[selectedTerminal.id] || regionAssignments[selectedTerminal.id] === String(selectedTerminal.regionId ?? "") || saving}
                  onClick={() => void saveRegion(selectedTerminal.id)}>Asignar región</button>
              </div>}
            </div>
            {activeProfile && <div className="space-y-6 p-5">
              <section>
                <h3 className="mb-3 font-bold">Personal y roles</h3>
                {activeProfile.equipo.length === 0
                  ? <p className="text-sm text-slate-500">No hay cuentas asignadas todavía.</p>
                  : <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead><tr className="bg-slate-100 text-xs uppercase text-slate-500"><th className="p-3">Nombre</th><th className="p-3">Usuario</th><th className="p-3">Rol</th><th className="p-3">Estado</th></tr></thead><tbody>
                    {activeProfile.equipo.map((member) => <tr key={member.id} className="border-t border-slate-200"><td className="p-3 font-semibold">{member.nombre}</td><td className="p-3">{member.username}</td><td className="p-3">{member.rol}</td><td className="p-3">{member.activo ? "Activo" : "Inactivo"}</td></tr>)}
                  </tbody></table></div>}
              </section>
              <section>
                <h3 className="mb-3 font-bold">Actividades registradas</h3>
                {activeProfile.actividades.length === 0
                  ? <p className="text-sm text-slate-500">Aún no hay operaciones diarias registradas.</p>
                  : <div className="overflow-x-auto"><table className="w-full min-w-[780px] text-left text-sm"><thead><tr className="bg-slate-100 text-xs uppercase text-slate-500"><th className="p-3">Fecha</th><th className="p-3">Unidad</th><th className="p-3">Discos</th><th className="p-3">Chofer</th><th className="p-3">Responsable</th><th className="p-3">Destino</th></tr></thead><tbody>
                    {activeProfile.actividades.map((activity) => <tr key={activity.id} className="border-t border-slate-200"><td className="whitespace-nowrap p-3">{new Date(activity.fecha).toLocaleString("es-MX")}</td><td className="p-3">{activity.unidadClave} · {activity.unidadNombre}</td><td className="p-3">{activity.discoBajaClave} → {activity.discoSubeClave} ({activity.posicionDisco})</td><td className="p-3">{activity.chofer}</td><td className="p-3">{activity.responsable}</td><td className="p-3">{activity.destino}</td></tr>)}
                  </tbody></table></div>}
              </section>
            </div>}
          </section>}
        </div>
      </section>
    </main>
  );
}
