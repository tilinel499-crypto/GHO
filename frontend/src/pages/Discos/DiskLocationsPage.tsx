import { useEffect, useMemo, useState } from "react";
import { fetchDiskLocations, type DiskLocationRecord } from "../../services/api";

function DiskLocationsPage() {
  const [records, setRecords] = useState<DiskLocationRecord[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchDiskLocations()
      .then((result) => { if (active) setRecords(result); })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "No se pudo consultar la ubicación de los discos.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const filteredRecords = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("es-MX");
    if (!normalizedQuery) return records;
    return records.filter((record) => [
      record.discoClave,
      record.terminal,
      record.unidadClave,
      record.unidadNombre,
      record.ubicacion,
      record.chofer,
    ].some((value) => value?.toLocaleLowerCase("es-MX").includes(normalizedQuery)));
  }, [query, records]);

  return (
    <main className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Consulta de activos</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-950">Ubicación de discos</h1>
          <p className="mt-1 text-sm text-slate-600">Terminal, unidad asignada, ubicación física y chofer responsable.</p>
        </div>
        <label className="w-full text-xs font-semibold text-slate-700 sm:max-w-sm">
          Buscar
          <input
            className="input mt-1"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Disco, unidad o chofer"
          />
        </label>
      </header>

      {error && <p role="alert" className="border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {loading ? <p role="status" className="text-sm text-slate-500">Consultando ubicaciones…</p> : (
        <div className="overflow-x-auto border-y border-slate-200 bg-white">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead><tr className="bg-slate-50 text-xs uppercase text-slate-600">
              <th className="px-4 py-3">Disco</th>
              <th className="px-4 py-3">Terminal</th>
              <th className="px-4 py-3">Unidad</th>
              <th className="px-4 py-3">Ubicación</th>
              <th className="px-4 py-3">Chofer responsable</th>
            </tr></thead>
            <tbody>
              {filteredRecords.map((record) => (
                <tr key={record.discoId} className="border-t border-slate-100 text-sm text-slate-800">
                  <td className="px-4 py-3 font-semibold">{record.discoClave}</td>
                  <td className="px-4 py-3">{record.terminal || "Sin terminal"}</td>
                  <td className="px-4 py-3">{[record.unidadClave, record.unidadNombre].filter(Boolean).join(" · ") || "Sin unidad"}</td>
                  <td className="px-4 py-3">{record.ubicacion || "Sin ubicación registrada"}</td>
                  <td className="px-4 py-3">{record.chofer || "Sin chofer asignado"}</td>
                </tr>
              ))}
              {!filteredRecords.length && <tr><td className="px-4 py-8 text-center text-sm text-slate-500" colSpan={5}>{records.length ? "No hay resultados para la búsqueda." : "No hay ubicaciones registradas para esta terminal."}</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {!loading && !error && <p className="text-xs text-slate-500">{filteredRecords.length} discos en el alcance permitido.</p>}
    </main>
  );
}

export default DiskLocationsPage;