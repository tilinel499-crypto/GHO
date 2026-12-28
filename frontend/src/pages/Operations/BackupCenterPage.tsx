import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../../context/AuthContext";
import { getRestoreTestSchedule } from "../../utils/restoreTestSchedule";
import {
  createDatabaseBackup,
  documentRestoreTest,
  fetchBackupCenterStatus,
  fetchDatabaseBackups,
  verifyDatabaseBackup,
  type BackupCenterStatus,
  type DatabaseBackup,
} from "../../services/api";

function BackupCenterPage() {
  const { user } = useAuth();
  const [status, setStatus] = useState<BackupCenterStatus | null>(null);
  const [backups, setBackups] = useState<DatabaseBackup[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [restoreDraft, setRestoreDraft] = useState({ destino: "", resultado: "EXITOSA" as "EXITOSA" | "FALLIDA", evidencia: "" });
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const canAdminister = user?.rol === "Administrador";
  const canVerify = canAdminister || user?.rol === "Supervisor";
  const latestRestoreTest = backups.flatMap((backup) => backup.pruebasRestauracion)
    .sort((first, second) => second.fechaPrueba.localeCompare(first.fechaPrueba))[0];
  const restoreTestSchedule = getRestoreTestSchedule(latestRestoreTest, new Date().toISOString().slice(0, 10));
  const nextRestoreTestDate = restoreTestSchedule.nextDate;
  const restoreTestDue = restoreTestSchedule.due;

  const loadData = useCallback(async () => {
    try {
      const [backupStatus, records] = await Promise.all([fetchBackupCenterStatus(), fetchDatabaseBackups()]);
      setError("");
      setStatus(backupStatus);
      setBackups(records);
    } catch (loadError: unknown) {
      setError(loadError instanceof Error ? loadError.message : "No se pudo consultar el centro de respaldos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  async function createBackup() {
    setWorking(true);
    setError("");
    setNotice("");
    try {
      const saved = await createDatabaseBackup();
      setNotice(`Respaldo ${saved.estado.toLowerCase()} registrado: ${saved.nombreArchivo}.`);
      await loadData();
    } catch (backupError: unknown) {
      setError(backupError instanceof Error ? backupError.message : "No se pudo crear el respaldo.");
      await loadData();
    } finally {
      setWorking(false);
    }
  }

  async function verify(id: number) {
    setWorking(true);
    setError("");
    setNotice("");
    try {
      const saved = await verifyDatabaseBackup(id);
      setNotice(`Verificación completada para ${saved.nombreArchivo}.`);
      await loadData();
    } catch (verifyError: unknown) {
      setError(verifyError instanceof Error ? verifyError.message : "No se pudo verificar el respaldo.");
      await loadData();
    } finally {
      setWorking(false);
    }
  }

  async function saveRestoreTest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selectedId === null) return;
    setWorking(true);
    setError("");
    setNotice("");
    try {
      await documentRestoreTest(selectedId, restoreDraft);
      setSelectedId(null);
      setRestoreDraft({ destino: "", resultado: "EXITOSA", evidencia: "" });
      setNotice("Se documentó la prueba externa de restauración.");
      await loadData();
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo documentar la prueba.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Administración · Continuidad</p>
          <h1 className="mt-1 text-3xl font-black text-slate-950">Respaldos y recuperación</h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-600">Crea respaldos manuales de PostgreSQL, verifica archivo y checksum, y conserva evidencia de pruebas de restauración en un destino aislado.</p>
        </div>
        {canAdminister && <button type="button" disabled={working || status?.configurado !== true} onClick={() => void createBackup()} className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50">
          {working ? "Procesando…" : "Crear respaldo"}
        </button>}
      </header>

      {status && <div className={`border-l-4 px-4 py-3 text-sm ${status.configurado ? "border-emerald-500 bg-emerald-50 text-emerald-900" : "border-amber-500 bg-amber-50 text-amber-950"}`}>
        <strong>{status.configurado ? "Configuración lista" : "Respaldos desactivados"}</strong>
        <p className="mt-1">{status.mensaje}</p>
      </div>}
      <section className={`border-l-4 px-4 py-3 text-sm ${restoreTestDue ? "border-amber-500 bg-amber-50 text-amber-950" : "border-emerald-500 bg-emerald-50 text-emerald-900"}`} aria-live="polite">
        <strong>{!latestRestoreTest ? "Primera prueba de restauración pendiente" : latestRestoreTest.resultado !== "EXITOSA" ? "Repetir la prueba de restauración fallida" : restoreTestDue ? "Prueba periódica vencida" : "Prueba periódica vigente"}</strong>
        <p className="mt-1">{!latestRestoreTest
          ? "No hay pruebas de restauración documentadas. Registra una validación en un entorno aislado."
          : latestRestoreTest.resultado !== "EXITOSA"
            ? `La última prueba registrada fue ${latestRestoreTest.resultado.toLowerCase()} el ${formatDate(latestRestoreTest.fechaPrueba)}. Documenta una nueva prueba exitosa.`
            : `Última prueba exitosa: ${formatDate(latestRestoreTest.fechaPrueba)} · siguiente fecha objetivo: ${nextRestoreTestDate}. Cadencia de referencia: 90 días.`}</p>
        <p className="mt-1 text-xs">Este recordatorio no ejecuta restauraciones; la prueba debe realizarse manualmente en una base aislada.</p>
      </section>
      {error && <p role="alert" className="border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="border-l-4 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{notice}</p>}

      <section className="border-y border-slate-200 bg-white p-5">
        <h2 className="font-bold text-slate-900">Ejecuciones registradas</h2>
        <p className="mt-1 text-xs text-slate-500">La aplicación no programa respaldos, no purga archivos y no restaura sobre la base de origen.</p>
        {loading ? <p className="py-8 text-sm text-slate-500">Cargando historial…</p>
          : backups.length === 0 ? <p className="py-8 text-sm text-slate-500">Todavía no hay respaldos registrados.</p>
            : <div className="mt-4 space-y-4">
              {backups.map((backup) => <article key={backup.id} className="border border-slate-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="break-all font-semibold text-slate-900">{backup.nombreArchivo}</h3>
                      <span className={`rounded-full px-2 py-1 text-[10px] font-black ${backup.estado === "VERIFICADO" ? "bg-emerald-100 text-emerald-800" : backup.estado === "FALLIDO" || backup.estado === "VERIFICACION_FALLIDA" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-900"}`}>{backup.estado.replaceAll("_", " ")}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">Base {backup.baseDatos} · creado por {backup.creadoPor} · {new Date(backup.fechaInicio).toLocaleString("es-MX")}{backup.tamanoBytes != null ? ` · ${formatBytes(backup.tamanoBytes)}` : ""}</p>
                    {backup.sha256 && <p className="mt-2 break-all font-mono text-[10px] text-slate-500">SHA-256: {backup.sha256}</p>}
                    {backup.detalle && <p className="mt-2 text-xs text-slate-600">{backup.detalle}</p>}
                  </div>
                  {canVerify && <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={working} onClick={() => void verify(backup.id)} className="rounded border border-blue-700 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-50 disabled:opacity-50">Verificar archivo</button>
                    {canAdminister && backup.estado === "VERIFICADO" && <button type="button" disabled={working} onClick={() => { setSelectedId(backup.id); setRestoreDraft({ destino: "", resultado: "EXITOSA", evidencia: "" }); }} className="rounded border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50">Registrar prueba de restauración</button>}
                  </div>}
                </div>
                {backup.pruebasRestauracion.length > 0 && <div className="mt-3 border-t border-slate-100 pt-3">
                  <p className="text-xs font-bold text-slate-700">Pruebas de restauración documentadas</p>
                  {backup.pruebasRestauracion.map((test) => <div key={test.id} className="mt-2 text-xs text-slate-600">
                    <strong>{test.resultado}</strong> · {test.destino} · {test.verificadoPor} · {new Date(test.fechaPrueba).toLocaleString("es-MX")}
                    <p>{test.evidencia}</p>
                  </div>)}
                </div>}
                {selectedId === backup.id && <form className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2" onSubmit={saveRestoreTest}>
                  <p className="text-xs text-amber-900 sm:col-span-2">Este formulario solo documenta una prueba que ya ejecutaste externamente; no ejecuta una restauración. Usa un entorno aislado, nunca la base de origen.</p>
                  <label className="text-xs font-semibold text-slate-700">Base o entorno aislado<input required maxLength={120} className="input mt-1 w-full" value={restoreDraft.destino} onChange={(event) => setRestoreDraft((current) => ({ ...current, destino: event.target.value }))} /></label>
                  <label className="text-xs font-semibold text-slate-700">Resultado<select className="input mt-1 w-full" value={restoreDraft.resultado} onChange={(event) => setRestoreDraft((current) => ({ ...current, resultado: event.target.value as "EXITOSA" | "FALLIDA" }))}><option value="EXITOSA">Exitosa</option><option value="FALLIDA">Fallida</option></select></label>
                  <label className="text-xs font-semibold text-slate-700 sm:col-span-2">Evidencia o resultado observado (mínimo 20 caracteres)<textarea required minLength={20} maxLength={1000} rows={3} className="input mt-1 w-full" value={restoreDraft.evidencia} onChange={(event) => setRestoreDraft((current) => ({ ...current, evidencia: event.target.value }))} /></label>
                  <div className="flex gap-2 sm:col-span-2">
                    <button type="submit" disabled={working || restoreDraft.evidencia.trim().length < 20} className="rounded bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{working ? "Guardando…" : "Guardar constancia"}</button>
                    <button type="button" onClick={() => setSelectedId(null)} className="rounded border border-slate-300 px-3 py-2 text-xs font-semibold">Cancelar</button>
                  </div>
                </form>}
              </article>)}
            </div>}
      </section>
      <p className="text-xs text-slate-500">El proceso requiere `pg_dump` y `pg_restore` en el servidor y la variable `GHO_BACKUP_DIRECTORY`. La verificación comprueba SHA-256 y estructura del archivo; una restauración real debe probarse por separado.</p>
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("es-MX");
}

export default BackupCenterPage;
