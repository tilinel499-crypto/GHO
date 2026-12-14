import { Link } from "react-router-dom";
import type { DiskRecord } from "../../context/OperationsContext";

interface DiskContextPanelProps {
  disk: DiskRecord;
  className?: string;
}

export default function DiskContextPanel({ disk, className = "" }: DiskContextPanelProps) {
  const physicalLocation = [disk.edificio, disk.cuarto, disk.rack, disk.dvr, disk.bahia]
    .filter(Boolean)
    .join(" · ");

  return <section
    aria-label={`Resumen del disco ${disk.clave}`}
    className={`border border-blue-100 bg-blue-50 p-4 ${className}`.trim()}
  >
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-blue-800">Disco seleccionado</p>
        <h2 className="mt-1 text-lg font-bold text-slate-950">{disk.clave}</h2>
        <p className="mt-1 text-sm text-slate-700">
          {[disk.marca, disk.modelo].filter(Boolean).join(" ") || "Marca y modelo sin registrar"}
          {" · "}Serie: {disk.numeroSerie || "Sin número de serie"}
        </p>
      </div>
      <Link
        className="inline-flex min-h-10 items-center border border-blue-700 px-3 py-2 text-sm font-semibold text-blue-800"
        to={`/discos?disk=${encodeURIComponent(disk.id)}`}
        target="_blank"
        rel="noreferrer"
      >
        Abrir ficha
      </Link>
    </div>
    <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
      <div><dt className="text-xs text-slate-500">Terminal / unidad</dt><dd className="font-medium text-slate-800">{disk.terminal || "Sin terminal"} / {disk.unidad || "Sin unidad"}</dd></div>
      <div><dt className="text-xs text-slate-500">Ubicación actual</dt><dd className="font-medium text-slate-800">{disk.ubicacionResguardo || physicalLocation || "Sin ubicación registrada"}</dd></div>
      <div><dt className="text-xs text-slate-500">Estado / SMART</dt><dd className="font-medium text-slate-800">{disk.estado} / {disk.smart}</dd></div>
      <div><dt className="text-xs text-slate-500">Capacidad</dt><dd className="font-medium text-slate-800">{disk.capacidadGb > 0 ? `${disk.capacidadGb} GB` : "Sin dato"}</dd></div>
      <div><dt className="text-xs text-slate-500">Temperatura / sectores</dt><dd className="font-medium text-slate-800">{disk.temperaturaC} °C / {disk.sectoresDanados}</dd></div>
      <div><dt className="text-xs text-slate-500">Horas de uso</dt><dd className="font-medium text-slate-800">{disk.horasUso.toLocaleString("es-MX")} h</dd></div>
    </dl>
  </section>;
}
