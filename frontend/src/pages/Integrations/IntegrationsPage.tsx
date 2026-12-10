import { Link } from "react-router-dom";

const integrations = [
  { group: "Sistemas empresariales", name: "ERP / SAP", status: "Pendiente de conexión", detail: "Requiere endpoint, método de autenticación y mapeo de activos, compras y órdenes." },
  { group: "Documentos", name: "SharePoint / OneDrive", status: "Pendiente de conexión", detail: "Requiere tenant, registro OAuth y permisos de biblioteca; el módulo actual guarda metadatos locales." },
  { group: "Comunicación", name: "Correo / WhatsApp / SMS", status: "Pendiente de conexión", detail: "Requiere proveedor, remitente verificado y reglas de escalamiento aprobadas." },
  { group: "Geoespacial", name: "Google Maps / GIS", status: "Preparación de sitios", detail: "La plataforma registra terminales y regiones; faltan coordenadas y credenciales del servicio cartográfico." },
  { group: "Telemetría", name: "Cámaras / sensores", status: "Inventario local", detail: "Se capturan estados de referencia; no hay conexión RTSP, SNMP ni recepción de telemetría en vivo." },
];

function IntegrationsPage() {
  return <div className="mx-auto max-w-6xl">
    <header className="mb-7"><p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Plataforma · conectividad</p><h1 className="mt-2 text-3xl font-bold text-slate-950">Integraciones y exportación</h1><p className="mt-2 text-sm text-slate-500">Estado de conectores empresariales y salidas disponibles con los datos actuales.</p></header>

    <section className="mb-5 border-y border-slate-200 bg-white p-5"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"><div><p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Disponible ahora</p><h2 className="mt-1 text-lg font-bold">Exportar reportes</h2><p className="mt-1 text-sm text-slate-500">CSV compatible con Excel y diálogo de impresión para generar PDF.</p></div><div className="flex flex-wrap gap-2"><Link className="border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50" to="/reportes/exportaciones">CSV / impresión PDF</Link><Link className="bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800" to="/reportes/ejecutivos">Reporte ejecutivo</Link></div></div></section>

    <section className="border-y border-slate-200 bg-white"><div className="border-b border-slate-200 px-5 py-4"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Conectores externos</p><h2 className="mt-1 text-lg font-bold">Estado de preparación</h2></div><div className="divide-y divide-slate-100">{integrations.map((item) => <article key={item.name} className="grid gap-3 px-5 py-4 sm:grid-cols-[150px_1fr_auto] sm:items-start"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{item.group}</p><div><h3 className="font-bold text-slate-900">{item.name}</h3><p className="mt-1 text-xs leading-5 text-slate-500">{item.detail}</p></div><span className={`w-fit px-2.5 py-1 text-[10px] font-bold ${item.status === "Inventario local" ? "bg-amber-100 text-amber-800" : item.status === "Preparación de sitios" ? "bg-blue-100 text-blue-800" : "bg-slate-100 text-slate-600"}`}>{item.status}</span></article>)}</div></section>

    <section className="mt-5 grid gap-4 sm:grid-cols-2"><Link to="/activos" className="border-y border-slate-200 bg-white p-5 hover:bg-slate-50"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Vista por sitio</p><h2 className="mt-1 font-bold">Inventario jerárquico</h2><p className="mt-2 text-xs text-slate-500">Terminal, rack, grabador, disco, cámara e infraestructura complementaria.</p></Link><Link to="/reportes/ejecutivos" className="border-y border-slate-200 bg-white p-5 hover:bg-slate-50"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Automatización</p><h2 className="mt-1 font-bold">Reporte ejecutivo actualizado</h2><p className="mt-2 text-xs text-slate-500">Resumen calculado al abrirse con los registros y riesgos actuales.</p></Link></section>

    <p className="mt-5 border-l-4 border-amber-400 bg-amber-50 px-4 py-3 text-xs text-amber-950">Las integraciones marcadas como pendientes no transmiten información. Para habilitarlas se necesita configurar servicios del lado servidor y proteger sus credenciales fuera del navegador.</p>
  </div>;
}

export default IntegrationsPage;