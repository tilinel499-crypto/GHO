import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/ui/Button";
import { getDiskRisk, useOperations, type DocumentRecord, type ProviderRecord } from "../../context/OperationsContext";

const documentTypes = ["Contrato", "Factura", "Evidencia", "Manual", "Certificado"] as const;

function EnterpriseOverviewPage() {
  const { data, setData } = useOperations();
  const [providerFormOpen, setProviderFormOpen] = useState(false);
  const [documentFormOpen, setDocumentFormOpen] = useState(false);
  const [providerDraft, setProviderDraft] = useState({ nombre: "", tipo: "Proveedor", contacto: "", correo: "", telefono: "" });
  const [documentDraft, setDocumentDraft] = useState({titulo: "", tipo: "Contrato" as DocumentRecord["tipo"], activo: "GHO-ATL-001", fecha: new Date().toISOString().slice(0, 10), responsable: "Carlos Cruz"});

  const kpis = useMemo(() => {
    const activeDisks = data.discos.filter((disk) => disk.estado !== "Retirado" && disk.estado !== "Destruido").length;
    const openIncidents = data.incidencias.filter((incident) => incident.estado !== "Solucionado").length;
    const today = new Date().toISOString().slice(0, 10);
    const scheduledDisks = data.discos.filter((disk) => disk.proximaRevision && disk.estado !== "Retirado" && disk.estado !== "Destruido");
    const overdueReviews = scheduledDisks.filter((disk) => disk.proximaRevision < today).length;
    const replacementCost = data.reemplazos.filter((request) => request.costoReal).reduce((sum, request) => sum + (request.costoReal ?? 0), 0);
    const averageHealth = data.discos.length ? Math.round(data.discos.reduce((sum, disk) => sum + (disk.smart === "Excelente" ? 100 : disk.smart === "Bueno" ? 90 : disk.smart === "Advertencia" ? 70 : 40), 0) / data.discos.length) : 0;
    const uptime = data.terminales.length ? data.terminales.reduce((sum, terminal) => sum + terminal.disponibilidad, 0) / data.terminales.length : null;
    const maintenanceCompliance = scheduledDisks.length ? Math.round((scheduledDisks.length - overdueReviews) / scheduledDisks.length * 100) : null;
    const incidentsThisYear = data.incidencias.filter((incident) => incident.fecha.startsWith(String(new Date().getFullYear()))).length;
    const incidentsLastYear = data.incidencias.filter((incident) => incident.fecha.startsWith(String(new Date().getFullYear() - 1))).length;
    const incidentsThisMonth = data.incidencias.filter((incident) => incident.fecha.startsWith(new Date().toISOString().slice(0, 7))).length;
    const previousMonthDate = new Date();
    previousMonthDate.setMonth(previousMonthDate.getMonth() - 1);
    const incidentsLastMonth = data.incidencias.filter((incident) => incident.fecha.startsWith(previousMonthDate.toISOString().slice(0, 7))).length;
    return { activeDisks, openIncidents, overdueReviews, replacementCost, averageHealth, uptime, maintenanceCompliance, incidentsThisYear, incidentsLastYear, incidentsThisMonth, incidentsLastMonth };
  }, [data]);

  const regionMetrics = useMemo(() => [...new Set(data.terminales.map((terminal) => terminal.region))].map((region) => {
    const terminals = data.terminales.filter((terminal) => terminal.region === region);
    const names = new Set(terminals.map((terminal) => terminal.nombre));
    const incidents = data.incidencias.filter((incident) => data.discos.some((disk) => disk.id === incident.discoId && names.has(disk.terminal) && incident.estado !== "Solucionado")).length;
    const highRisk = data.discos.filter((disk) => names.has(disk.terminal) && getDiskRisk(disk, data.incidencias.filter((incident) => incident.discoId === disk.id).length).label === "Alto").length;
    return { region, terminals: terminals.length, uptime: terminals.reduce((sum, terminal) => sum + terminal.disponibilidad, 0) / terminals.length, incidents, highRisk };
  }), [data]);

  const monthlyComparison = useMemo(() => Array.from({ length: 12 }, (_, index) => {
    const monthNumber = index + 1;
    const month = String(monthNumber).padStart(2, "0");
    const currentYear = new Date().getFullYear();
    const current = data.incidencias.filter((incident) => incident.fecha.startsWith(`${currentYear}-${month}`)).length;
    const previous = data.incidencias.filter((incident) => incident.fecha.startsWith(`${currentYear - 1}-${month}`)).length;
    return { month: new Intl.DateTimeFormat("es-MX", { month: "short" }).format(new Date(currentYear, monthNumber - 1, 1)), current, previous };
  }), [data.incidencias]);
  const maxMonthlyIncidents = Math.max(1, ...monthlyComparison.flatMap((item) => [item.current, item.previous]));

  function addProvider(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const provider: ProviderRecord = { id: `PROV-${Date.now()}`, ...providerDraft, activo: true };
    setData((current) => ({ ...current, proveedores: [provider, ...current.proveedores] }));
    setProviderDraft({ nombre: "", tipo: "Proveedor", contacto: "", correo: "", telefono: "" });
    setProviderFormOpen(false);
  }

  function addDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const document: DocumentRecord = { id: `DOC-${Date.now()}`, ...documentDraft, estado: "Activo" };
    setData((current) => ({ ...current, documentos: [document, ...current.documentos] }));
    setDocumentDraft({ titulo: "", tipo: "Contrato", activo: "GHO-ATL-001", fecha: new Date().toISOString().slice(0, 10), responsable: "Carlos Cruz" });
    setDocumentFormOpen(false);
  }

  return (
    <div className="mx-auto max-w-[1500px]">
      <header className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">GHO · Gobierno empresarial</p><h1 className="mt-2 text-3xl font-bold text-slate-950">Control corporativo</h1><p className="mt-2 text-sm text-slate-500">Indicadores, proveedores, contratos y evidencia documental.</p></div>
        <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => setProviderFormOpen(true)}>Nuevo proveedor</Button><Button onClick={() => setDocumentFormOpen(true)}>Subir documento</Button></div>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard label="Activos operativos" value={String(kpis.activeDisks + data.grabadores.length + data.camaras.length)} detail="Discos, grabadores y cámaras" tone="blue" />
        <KpiCard label="Incidencias abiertas" value={String(kpis.openIncidents)} detail="Pendientes de solución" tone="red" />
        <KpiCard label="Revisiones vencidas" value={String(kpis.overdueReviews)} detail="Requiere intervención" tone="amber" />
        <KpiCard label="Costo de reemplazos" value={`$${kpis.replacementCost.toLocaleString("es-MX")} MXN`} detail="Costos cerrados" tone="violet" />
        <KpiCard label="Salud promedio" value={`${kpis.averageHealth}%`} detail="Puntuación de inventario" tone="green" />
      </section>

      <section className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Uptime promedio" value={kpis.uptime === null ? "Sin datos" : `${kpis.uptime.toFixed(1)}%`} detail="Disponibilidad registrada por terminal" />
        <MetricCard label="Cumplimiento mantenimiento" value={kpis.maintenanceCompliance === null ? "Sin programa" : `${kpis.maintenanceCompliance}%`} detail="Revisiones no vencidas / programadas" />
        <MetricCard label="Incidencias del mes" value={String(kpis.incidentsThisMonth)} detail={`${kpis.incidentsLastMonth} el mes anterior`} />
        <MetricCard label="Incidencias del año" value={String(kpis.incidentsThisYear)} detail={`${kpis.incidentsLastYear} el año anterior`} />
      </section>

      <section className="mt-5 border-y border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Comparativo anual</p><h2 className="mt-1 text-lg font-bold">Incidencias por mes</h2></div><div className="flex gap-4 text-[10px] text-slate-500"><span><i className="mr-1 inline-block h-2 w-2 bg-blue-600" />Año actual</span><span><i className="mr-1 inline-block h-2 w-2 bg-slate-300" />Año anterior</span></div></div>
        <div className="mt-5 grid grid-cols-6 gap-3 sm:grid-cols-12">{monthlyComparison.map((item) => <div key={item.month} className="flex min-w-0 flex-col items-center gap-1"><div className="flex h-24 w-full items-end justify-center gap-1 border-b border-slate-200"><span className="w-2/5 max-w-4 bg-slate-300" style={{ height: `${item.previous ? Math.max(5, item.previous / maxMonthlyIncidents * 100) : 2}%` }} title={`${item.previous} incidencias año anterior`} /><span className="w-2/5 max-w-4 bg-blue-600" style={{ height: `${item.current ? Math.max(5, item.current / maxMonthlyIncidents * 100) : 2}%` }} title={`${item.current} incidencias año actual`} /></div><span className="text-[9px] text-slate-500">{item.month}</span></div>)}</div>
        <p className="mt-3 text-[10px] text-slate-400">MTBF y MTTR pendientes: el registro actual no almacena duración de interrupción ni fecha de resolución.</p>
      </section>

      <section className="mt-5 overflow-x-auto border-y border-slate-200 bg-white">
        <div className="px-5 py-4"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Desempeño por sitio</p><h2 className="mt-1 text-lg font-bold">Región y terminal</h2></div>
        <table className="w-full min-w-[720px] border-collapse text-left"><thead><tr>{["Región", "Terminales", "Uptime", "Incidencias abiertas", "Activos en alto riesgo"].map((heading) => <th key={heading} className="bg-slate-100 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-500">{heading}</th>)}</tr></thead><tbody>{regionMetrics.map((metric) => <tr key={metric.region}><td className="border-t border-slate-200 px-4 py-3 text-sm font-semibold">{metric.region}</td><td className="border-t border-slate-200 px-4 py-3 text-sm">{metric.terminals}</td><td className="border-t border-slate-200 px-4 py-3 text-sm">{metric.uptime.toFixed(1)}%</td><td className="border-t border-slate-200 px-4 py-3 text-sm">{metric.incidents}</td><td className="border-t border-slate-200 px-4 py-3 text-sm">{metric.highRisk}</td></tr>)}</tbody></table>
        {!regionMetrics.length && <p className="px-5 py-8 text-center text-sm text-slate-500">Agrega terminales para consultar indicadores por sitio.</p>}
      </section>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.05fr_.95fr]">
        <section className="border-y border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Inventario</p><h2 className="mt-1 text-lg font-bold">Distribución por estado</h2></div><Link to="/discos" className="text-xs font-semibold text-blue-700">Ver inventario →</Link></div><div className="mt-5 grid gap-3 sm:grid-cols-3">{statuses.map((status) => { const count = data.discos.filter((disk) => disk.estado === status).length; const percent = data.discos.length ? Math.round(count / data.discos.length * 100) : 0; return <div key={status} className="border border-slate-200 p-4"><p className="text-xs text-slate-500">{status}</p><p className="mt-2 text-2xl font-bold">{count}</p><div className="mt-3 h-1.5 overflow-hidden rounded bg-slate-100"><div className="h-full rounded bg-blue-600" style={{ width: `${percent}%` }} /></div><p className="mt-2 text-[10px] text-slate-400">{percent}% del inventario</p></div>; })}</div></section>
        <section className="border-y border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Operación</p><h2 className="mt-1 text-lg font-bold">Riesgo y cumplimiento</h2></div><Link to="/riesgos" className="text-xs font-semibold text-blue-700">Ver riesgo →</Link></div><div className="mt-5 space-y-4">{[["Alta prioridad", data.discos.filter((disk) => disk.smart === "Critico" || disk.sectoresDanados > 0).length], ["Revisiones programadas", data.discos.filter((disk) => disk.proximaRevision).length], ["Incidencias abiertas", data.incidencias.filter((incident) => incident.estado !== "Solucionado").length]].map(([label, value]) => <div key={String(label)}><div className="flex justify-between text-xs"><span className="text-slate-600">{label}</span><strong>{value}</strong></div><div className="mt-2 h-1.5 rounded bg-slate-100"><div className="h-full rounded bg-gradient-to-r from-orange-500 to-red-500" style={{ width: `${Math.min(100, Number(value) * 20)}%` }} /></div></div>)}</div></section>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <section className="border-y border-slate-200 bg-white"><div className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Proveedores</p><h2 className="mt-1 font-bold">Catalogo, compras y contactos</h2></div><Button variant="secondary" onClick={() => setProviderFormOpen(true)}>Agregar</Button></div><div className="divide-y divide-slate-100">{data.proveedores.map((provider) => { const purchases = data.discos.filter((disk) => disk.proveedor?.toLocaleLowerCase() === provider.nombre.toLocaleLowerCase()); const total = purchases.reduce((sum, disk) => sum + (disk.costoCompra ?? 0), 0); return <article key={provider.id} className="p-4"><div className="flex flex-col justify-between gap-3 sm:flex-row"><div><h3 className="font-bold text-slate-900">{provider.nombre}</h3><p className="mt-1 text-xs text-slate-500">{provider.tipo} · {provider.contacto}</p></div><div className="text-right text-xs"><p className="text-slate-600">{provider.correo}</p><p className="mt-1 text-slate-500">{provider.telefono}</p></div></div><div className="mt-3 border-t border-slate-100 pt-3 text-xs"><p className="font-semibold text-slate-700">{purchases.length} compra(s) vinculada(s) · ${total.toLocaleString("es-MX")} MXN</p>{purchases.map((disk) => <p key={disk.id} className="mt-1 text-slate-500">{disk.clave} · factura {disk.factura || "sin folio"} · garantía hasta {disk.fechaGarantia || "sin dato"}</p>)}</div></article>; })}</div></section>
        <section className="border-y border-slate-200 bg-white"><div className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Documentos</p><h2 className="mt-1 font-bold">Evidencia y cumplimiento</h2></div><Button variant="secondary" onClick={() => setDocumentFormOpen(true)}>Registrar</Button></div><div className="divide-y divide-slate-100">{data.documentos.map((document) => <article key={document.id} className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"><div><h3 className="font-bold text-slate-900">{document.titulo}</h3><p className="mt-1 text-xs text-slate-500">{document.tipo} · {document.activo} · {document.fecha}</p></div><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${document.estado === "Activo" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{document.estado}</span></article>)}<p className="px-4 py-3 text-[10px] text-slate-400">Se registra la referencia del documento; el archivo requiere almacenamiento integrado en backend.</p></div></section>
      </div>

      {providerFormOpen && <Modal title="Nuevo proveedor" onClose={() => setProviderFormOpen(false)}><form onSubmit={addProvider} className="space-y-4"><Field label="Nombre" value={providerDraft.nombre} onChange={(value) => setProviderDraft({ ...providerDraft, nombre: value })} required /><div className="grid gap-3 sm:grid-cols-2"><Field label="Tipo" value={providerDraft.tipo} onChange={(value) => setProviderDraft({ ...providerDraft, tipo: value })} required /><Field label="Contacto" value={providerDraft.contacto} onChange={(value) => setProviderDraft({ ...providerDraft, contacto: value })} required /></div><div className="grid gap-3 sm:grid-cols-2"><Field label="Correo" type="email" value={providerDraft.correo} onChange={(value) => setProviderDraft({ ...providerDraft, correo: value })} /><Field label="Teléfono" value={providerDraft.telefono} onChange={(value) => setProviderDraft({ ...providerDraft, telefono: value })} /></div><div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setProviderFormOpen(false)}>Cancelar</Button><Button type="submit">Guardar proveedor</Button></div></form></Modal>}
      {documentFormOpen && <Modal title="Registrar documento" onClose={() => setDocumentFormOpen(false)}><form onSubmit={addDocument} className="space-y-4"><Field label="Título" value={documentDraft.titulo} onChange={(value) => setDocumentDraft({ ...documentDraft, titulo: value })} required /><div className="grid gap-3 sm:grid-cols-2"><select className="input" value={documentDraft.tipo} onChange={(event) => setDocumentDraft({ ...documentDraft, tipo: event.target.value as DocumentRecord["tipo"] })}>{documentTypes.map((type) => <option key={type}>{type}</option>)}</select><Field label="Activo" value={documentDraft.activo} onChange={(value) => setDocumentDraft({ ...documentDraft, activo: value })} required /></div><div className="grid gap-3 sm:grid-cols-2"><Field label="Fecha" type="date" value={documentDraft.fecha} onChange={(value) => setDocumentDraft({ ...documentDraft, fecha: value })} required /><Field label="Responsable" value={documentDraft.responsable} onChange={(value) => setDocumentDraft({ ...documentDraft, responsable: value })} required /></div><p className="text-xs text-slate-500">Por ahora se guarda la ficha del documento, no el archivo.</p><div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setDocumentFormOpen(false)}>Cancelar</Button><Button type="submit">Guardar documento</Button></div></form></Modal>}
    </div>
  );
}

const statuses = ["Operativo", "En observacion", "Proximo a reemplazo", "Retirado", "Destruido"] as const;

function KpiCard({ label, value, detail, tone }: { label: string; value: string; detail: string; tone: "blue" | "red" | "amber" | "violet" | "green" }) {
  const colors = { blue: "bg-blue-50 text-blue-700", red: "bg-red-50 text-red-700", amber: "bg-amber-50 text-amber-700", violet: "bg-violet-50 text-violet-700", green: "bg-emerald-50 text-emerald-700" };
  return <article className="border-y border-slate-200 bg-white p-5"><span className={`inline-grid h-9 w-9 place-items-center rounded-xl text-sm font-bold ${colors[tone]}`}>{tone === "blue" ? "▦" : tone === "red" ? "!" : tone === "amber" ? "◷" : tone === "violet" ? "$" : "✓"}</span><p className="mt-4 text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold text-slate-950">{value}</p><p className="mt-1 text-[11px] text-slate-400">{detail}</p></article>;
}

function MetricCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <article className="border-y border-slate-200 bg-white p-4"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</p><p className="mt-2 text-xl font-bold text-slate-950">{value}</p><p className="mt-1 text-[10px] text-slate-400">{detail}</p></article>;
}

function Field({ label, value, onChange, type = "text", required = false }: { label: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean }) {
  return <label className="block text-xs font-semibold text-slate-700">{label}<input className="input mt-1" type={type} value={value} required={required} onChange={(event) => onChange(event.target.value)} /></label>;
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="w-full max-w-xl bg-white p-6 shadow-2xl" role="dialog" aria-modal="true"><div className="mb-5 flex items-center justify-between"><h2 className="text-xl font-bold">{title}</h2><button type="button" onClick={onClose} aria-label="Cerrar">✕</button></div>{children}</section></div>;
}

export default EnterpriseOverviewPage;
