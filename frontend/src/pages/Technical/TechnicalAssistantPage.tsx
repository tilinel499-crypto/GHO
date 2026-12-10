import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import { useOperations, type SmartStatus } from "../../context/OperationsContext";
import { diagnoseDisk, diskDiagnosticInput, technicalKnowledge, type DiagnosticInput } from "../../utils/diskExpertSystem";

const initialInput: DiagnosticInput = { temperaturaC: 35, sectoresDanados: 0, horasUso: 0, smart: "Bueno", edadAnios: 0, incidencias: 0 };

function TechnicalAssistantPage() {
  const { data, setData } = useOperations();
  const [searchParams] = useSearchParams();
  const [selectedDiskId, setSelectedDiskId] = useState(searchParams.get("disk") ?? "");
  const [input, setInput] = useState(initialInput);
  const [checked, setChecked] = useState(false);
  const selectedDisk = data.discos.find((disk) => disk.id === selectedDiskId);
  const diagnosis = useMemo(() => diagnoseDisk(input), [input]);
  const visibleKnowledge = technicalKnowledge.filter((entry) => {
    if (entry.code.includes("05")) return input.sectoresDanados > 0;
    if (entry.code.includes("50")) return input.temperaturaC > 50;
    if (entry.code.includes("SMART")) return input.smart === "Advertencia" || input.smart === "Critico";
    return input.horasUso >= 20_000;
  });

  useEffect(() => {
    const diskId = searchParams.get("disk");
    const disk = data.discos.find((item) => item.id === diskId);
    if (!disk) return;
    setSelectedDiskId(disk.id);
    setInput(diskDiagnosticInput(disk, data.incidencias.filter((incident) => incident.discoId === disk.id).length));
    setChecked(false);
  }, [data.discos, data.incidencias, searchParams]);

  function update<K extends keyof DiagnosticInput>(field: K, value: DiagnosticInput[K]) {
    setInput((current) => ({ ...current, [field]: value }));
    setChecked(false);
  }

  function saveDiagnosis() {
    if (!selectedDisk) return;
    const today = new Date().toISOString().slice(0, 10);
    const detail = `${diagnosis.title}. ${diagnosis.findings.join(" ")} Acciones: ${diagnosis.actions.join(" ")}`;
    const event = { id: crypto.randomUUID(), discoId: selectedDisk.id, fecha: today, accion: "Diagnostico tecnico", usuario: "Tecnico en turno", descripcion: detail };
    const audit = { id: crypto.randomUUID(), usuario: "Tecnico en turno", accion: "Diagnostico experto ejecutado", activo: selectedDisk.clave, fecha: `${today} 12:00`, antes: selectedDisk.smart, despues: diagnosis.title };
    setData((current) => ({ ...current, historial: [event, ...current.historial], auditoria: [audit, ...current.auditoria] }));
    setChecked(true);
  }

  const tone = diagnosis.severity === "critico" ? "border-red-300 bg-red-50 text-red-950" : diagnosis.severity === "alto" ? "border-orange-300 bg-orange-50 text-orange-950" : diagnosis.severity === "atencion" ? "border-amber-300 bg-amber-50 text-amber-950" : "border-emerald-300 bg-emerald-50 text-emerald-950";
  const priority = diagnosis.severity === "critico" ? "Crítica" : diagnosis.severity === "alto" ? "Alta" : diagnosis.severity === "atencion" ? "Media" : "Baja";
  const impact = diagnosis.severity === "critico" ? "Alto · continuidad de grabación" : diagnosis.severity === "alto" ? "Medio · retención y disponibilidad" : diagnosis.severity === "atencion" ? "Moderado · requiere seguimiento" : "Bajo · operación estable según lecturas";

  return <div className="mx-auto max-w-6xl">
    <header className="mb-7"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">Herramientas de campo · reglas tecnicas</p><h1 className="mt-2 text-3xl font-bold text-slate-950">Asistente de diagnóstico</h1><p className="mt-2 text-sm text-slate-500">Evalúa datos SMART y condiciones reportadas; la conclusión apoya al técnico, no sustituye su inspección.</p></header>
    <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <Card title="Lecturas del activo"><div className="space-y-4">
        <label className="block text-sm font-semibold">Disco asociado<select className="input mt-1" value={selectedDiskId} onChange={(event) => { const disk = data.discos.find((item) => item.id === event.target.value); setSelectedDiskId(event.target.value); if (disk) setInput(diskDiagnosticInput(disk, data.incidencias.filter((incident) => incident.discoId === disk.id).length)); else setInput(initialInput); setChecked(false); }}><option value="">Captura manual</option>{data.discos.filter((disk) => disk.estado !== "Retirado" && disk.estado !== "Destruido").map((disk) => <option key={disk.id} value={disk.id}>{disk.clave} · {disk.terminal}</option>)}</select></label>
        {selectedDisk && <div className="flex flex-wrap gap-2 text-xs"><Link className="border border-slate-200 px-2 py-1" to={`/activos?disk=${selectedDisk.id}`}>Ficha 360°</Link><Link className="border border-slate-200 px-2 py-1" to={`/discos?disk=${selectedDisk.id}`}>Ver disco</Link><Link className="border border-slate-200 px-2 py-1" to={`/revisiones/nueva?disk=${selectedDisk.id}`}>Registrar revisión</Link><Link className="border border-slate-200 px-2 py-1" to={`/activos?disk=${selectedDisk.id}`}>Subir fotografía</Link></div>}
        <div className="grid gap-3 sm:grid-cols-2"><NumberField label="Temperatura (°C)" value={input.temperaturaC} onChange={(value) => update("temperaturaC", value)} /><NumberField label="Sectores dañados" value={input.sectoresDanados} onChange={(value) => update("sectoresDanados", value)} /><NumberField label="Horas de uso" value={input.horasUso} onChange={(value) => update("horasUso", value)} /><NumberField label="Antigüedad (años)" step="0.1" value={input.edadAnios} onChange={(value) => update("edadAnios", value)} /><NumberField label="Incidencias previas" value={input.incidencias} onChange={(value) => update("incidencias", value)} /><label className="block text-sm font-semibold">Estado SMART<select className="input mt-1" value={input.smart} onChange={(event) => update("smart", event.target.value as SmartStatus)}>{["Excelente", "Bueno", "Advertencia", "Critico"].map((value) => <option key={value}>{value}</option>)}</select></label></div>
        <Button onClick={() => setChecked(true)} icon="⌕">Evaluar lecturas</Button>
      </div></Card>

      <section className={`border border-l-4 p-5 ${tone}`} aria-live="polite">
        <p className="text-xs font-bold uppercase tracking-wider">Resultado de reglas expertas</p>
        <h2 className="mt-2 text-2xl font-bold">{diagnosis.title}</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 border-y border-current/15 py-3 text-sm"><p>Prioridad<strong className="mt-1 block">{priority}</strong></p><p>Impacto<strong className="mt-1 block">{impact}</strong></p></div>
        {diagnosis.horizonDays && <p className="mt-3 text-sm font-semibold">Evaluar sustitución en un máximo de {diagnosis.horizonDays} días, previa validación del responsable técnico.</p>}
        {selectedDisk && <p className="mt-2 text-xs">Costo de compra registrado: {selectedDisk.costoCompra ? `$${selectedDisk.costoCompra.toLocaleString("es-MX")} MXN (referencia histórica)` : "sin dato; requiere cotización actual"}.</p>}
        <h3 className="mt-5 text-sm font-bold">Hallazgos</h3><ul className="mt-2 list-disc space-y-2 pl-5 text-sm">{diagnosis.findings.map((finding) => <li key={finding}>{finding}</li>)}</ul>
        <h3 className="mt-5 text-sm font-bold">Acciones sugeridas</h3><ul className="mt-2 list-disc space-y-2 pl-5 text-sm">{diagnosis.actions.map((action) => <li key={action}>{action}</li>)}</ul>
        <p className="mt-5 border-t border-current/15 pt-3 text-xs">Las reglas son heurísticas configurables; no calculan una probabilidad estadística ni sustituyen SMART del fabricante.</p>
        {selectedDisk && <div className="mt-4 flex flex-wrap items-center gap-2"><Button variant="secondary" onClick={saveDiagnosis}>Guardar en historial</Button><Link className="border border-current/30 px-3 py-2 text-sm font-semibold" to={`/incidencias?new=1&disk=${selectedDisk.id}`}>Abrir incidencia</Link><Link className="border border-current/30 px-3 py-2 text-sm font-semibold" to={`/ordenes?new=1&disk=${selectedDisk.id}`}>Crear orden</Link>{checked && <span className="text-xs font-semibold">Diagnóstico guardado en bitácora</span>}</div>}
      </section>
    </div>

    <section className="mt-6"><div className="mb-3"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Manual inteligente</p><h2 className="mt-1 text-xl font-bold">Base de conocimiento técnica</h2></div><div className="grid gap-4 md:grid-cols-2">{(visibleKnowledge.length ? visibleKnowledge : technicalKnowledge).map((entry) => <article key={entry.code} className="border-y border-slate-200 bg-white p-5"><h3 className="font-bold text-slate-900">{entry.code}</h3><p className="mt-3 text-sm text-slate-600"><strong>Causa posible:</strong> {entry.cause}</p><ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">{entry.actions.map((action) => <li key={action}>{action}</li>)}</ul></article>)}</div></section>
  </div>;
}

function NumberField({ label, value, onChange, step = "1" }: { label: string; value: number; onChange: (value: number) => void; step?: string }) {
  return <label className="block text-sm font-semibold">{label}<input className="input mt-1" type="number" min="0" step={step} value={value} onChange={(event) => onChange(Math.max(0, Number(event.target.value) || 0))} /></label>;
}

export default TechnicalAssistantPage;
