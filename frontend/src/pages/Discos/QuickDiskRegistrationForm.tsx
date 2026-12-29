import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import SharedCatalogField from "../../components/common/SharedCatalogField";
import { useAuth } from "../../context/AuthContext";
import { fetchTerminalOptions, registerDiskQuick, type DiskIdentifierType, type QuickDiskRegistrationResponse, type TerminalOption } from "../../services/api";
import { createDiskCaptureQrUrl } from "../../utils/diskQr";
import { saveOfflineDiskDraft, type OfflineDiskDraft } from "../../utils/offlineDiskDrafts";

interface QuickDiskRegistrationFormProps {
  identifier: string;
  allowIdentifierEdit?: boolean;
  defaultIdentifierType?: DiskIdentifierType;
  reportConflicts?: boolean;
  brands: string[];
  modelsByBrand: Record<string, string[]>;
  onComplete: (result: QuickDiskRegistrationResponse) => void;
  onOfflineDraftSaved?: (draft: OfflineDiskDraft) => void;
}

export default function QuickDiskRegistrationForm({
  identifier,
  allowIdentifierEdit = false,
  defaultIdentifierType = "ETIQUETA",
  reportConflicts = false,
  brands,
  modelsByBrand,
  onComplete,
  onOfflineDraftSaved,
}: QuickDiskRegistrationFormProps) {
  const { user } = useAuth();
  const [terminals, setTerminals] = useState<TerminalOption[]>([]);
  const [terminalError, setTerminalError] = useState("");
  const [identifierValue, setIdentifierValue] = useState(identifier);
  const [identifierType, setIdentifierType] = useState<DiskIdentifierType>(defaultIdentifierType);
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [numeroSerie, setNumeroSerie] = useState("");
  const [terminal, setTerminal] = useState(user?.terminalNombre ?? "");
  const [terminalsLoaded, setTerminalsLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<QuickDiskRegistrationResponse | null>(null);
  const [queuedDraft, setQueuedDraft] = useState<OfflineDiskDraft | null>(null);

  useEffect(() => {
    let active = true;
    fetchTerminalOptions().then((items) => {
      if (!active) return;
      const activeItems = items.filter((item) => item.activo);
      setTerminals(activeItems);
      setTerminal((current) => {
        const preferred = activeItems.find((item) => item.nombre.toLocaleLowerCase("es-MX")
          === user?.terminalNombre?.trim().toLocaleLowerCase("es-MX"));
        if (preferred) return preferred.nombre;
        const currentOption = activeItems.find((item) => item.nombre.toLocaleLowerCase("es-MX")
          === current.toLocaleLowerCase("es-MX"));
        return currentOption?.nombre ?? activeItems[0]?.nombre ?? current;
      });
    }).catch((loadError: unknown) => {
      if (active) setTerminalError(loadError instanceof Error
        ? `No se pudieron cargar las terminales: ${loadError.message}`
        : "No se pudieron cargar las terminales.");
    }).finally(() => { if (active) setTerminalsLoaded(true); });
    return () => { active = false; };
  }, [user?.terminalNombre]);

  const modelOptions = useMemo(() => modelsByBrand[marca] ?? [], [marca, modelsByBrand]);
  const terminalOptions = terminals;
  const noTerminalAvailable = terminalsLoaded && !terminalError && !terminals.length;

  useEffect(() => {
    if (identifierType === "SERIE_FISICA" && !numeroSerie.trim()) {
      setNumeroSerie(identifierValue.trim());
    }
  }, [identifierType, identifierValue, numeroSerie]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const request = {
      identificador: identifierValue.trim(),
      tipoIdentificador: identifierType,
      marca: marca.trim(),
      modelo: modelo.trim(),
      numeroSerie: numeroSerie.trim() || undefined,
      terminal,
      reportarDiscrepancia: reportConflicts,
    };
    try {
      if (!navigator.onLine) {
        const draft = saveOfflineDiskDraft(request, undefined, user?.username);
        setQueuedDraft(draft);
        onOfflineDraftSaved?.(draft);
        return;
      }
      const saved = await registerDiskQuick(request);
      setResult(saved);
      onComplete(saved);
    } catch (submitError: unknown) {
      const message = submitError instanceof Error ? submitError.message : "No se pudo registrar el disco.";
      if (message.startsWith("No se pudo conectar con el backend.")) {
        try {
          const draft = saveOfflineDiskDraft(request, undefined, user?.username);
          setQueuedDraft(draft);
          onOfflineDraftSaved?.(draft);
        } catch (storageError: unknown) {
          setError(storageError instanceof Error ? storageError.message : "No se pudo guardar el borrador local.");
        }
      } else {
        setError(message);
      }
    } finally {
      setSaving(false);
    }
  }

  if (queuedDraft) {
    return <div className="mt-4 border-t border-amber-200 pt-4" role="status">
      <p className="font-semibold text-amber-950">Borrador guardado en este dispositivo.</p>
      <p className="mt-1 text-sm text-slate-700">Se sincronizará cuando vuelva la conexión. No se guardó ninguna contraseña ni inventario.</p>
      <p className="mt-1 text-xs text-slate-600">{queuedDraft.request.identificador} · {queuedDraft.request.marca} {queuedDraft.request.modelo} · {queuedDraft.request.terminal}</p>
    </div>;
  }

  if (result) {
    return <div className="mt-4 border-t border-emerald-200 pt-4" aria-live="polite">
      <p className="font-semibold text-emerald-950">{result.mensaje}</p>
      {result.disk && <p className="mt-1 text-sm text-slate-700">
        {result.disk.clave} · {result.disk.marca} {result.disk.modelo}
        {result.disk.numeroSerie ? ` · S/N ${result.disk.numeroSerie}` : ""}
      </p>}
      {result.resultado === "EXISTENTE" && result.disk && <Link
        className="mt-2 inline-flex text-sm font-semibold text-blue-800 underline"
        to={`/discos?disk=${encodeURIComponent(result.disk.id)}`}
      >
        Abrir ficha del disco existente
      </Link>}
      {result.resultado === "CREADO" && result.disk && <div className="mt-3 flex flex-wrap items-center gap-4">
        <QRCodeSVG value={createDiskCaptureQrUrl(result.disk.id)} size={112} aria-label={`QR del disco ${result.disk.clave}`} />
        <div className="text-xs text-slate-600">
          <p>Clave HDO generada: <strong>{result.disk.clave}</strong></p>
          <p>Responsable: el usuario autenticado</p>
          <p>Fecha: {new Date(result.fechaRegistro).toLocaleString()}</p>
        </div>
      </div>}
      {result.validacionId && <p className="mt-2 text-sm text-amber-900">Folio de validación: {result.validacionId}</p>}
    </div>;
  }

  return <form className="mt-4 space-y-3 border-t border-amber-200 pt-4" onSubmit={(event) => void submit(event)}>
    <h3 className="font-bold text-amber-950">Registro rápido del disco</h3>
    {allowIdentifierEdit
      ? <label className="block text-sm font-semibold text-slate-800">Identificador físico
        <input className="input mt-1" value={identifierValue} onChange={(event) => setIdentifierValue(event.target.value)} maxLength={200} required />
        <span className="mt-1 block text-xs font-normal text-slate-600">Confirma o corrige el texto detectado antes de registrar.</span>
      </label>
      : <p className="text-sm text-amber-900">Identificador físico confirmado: <strong>{identifier}</strong></p>}
    <label className="block text-sm font-semibold text-slate-800">Tipo de identificador capturado
      <select className="input mt-1" value={identifierType} onChange={(event) => setIdentifierType(event.target.value as DiskIdentifierType)}>
        <option value="ETIQUETA">Etiqueta del disco</option>
        <option value="QR">Código QR</option>
        <option value="SERIE_FISICA">Número de serie</option>
        <option value="OTRO">Otro identificador</option>
      </select>
      <span className="mt-1 block text-xs font-normal text-slate-600">El valor leído se conservará como identificador asociado; la clave interna HDO se genera por separado.</span>
    </label>
    {terminalError && <p role={navigator.onLine ? "alert" : "status"} className={`text-sm ${navigator.onLine ? "text-red-800" : "text-amber-900"}`}>{terminalError}{!navigator.onLine ? " Puedes guardar este registro como borrador local." : ""}</p>}
    {noTerminalAvailable && <p role={navigator.onLine ? "alert" : "status"} className={`text-sm ${navigator.onLine ? "text-red-800" : "text-amber-900"}`}>No hay una terminal asignada disponible para esta cuenta. Verifica la asignación con Administración.</p>}
    <div className="grid gap-3 sm:grid-cols-2">
      <SharedCatalogField id="quick-disk-brand" label="Fabricante" catalog="disco.marca" value={marca} suggestions={brands} onChange={setMarca} maxLength={100} required />
      <SharedCatalogField id="quick-disk-model" label="Modelo" catalog="disco.modelo" value={modelo} suggestions={modelOptions} onChange={setModelo} maxLength={100} required />
      <label className="text-sm font-semibold text-slate-700">Número de serie <span className="font-normal">(opcional)</span>
        <input className="input mt-1" value={numeroSerie} onChange={(event) => setNumeroSerie(event.target.value)} maxLength={150} />
      </label>
      <label className="text-sm font-semibold text-slate-700">Terminal de registro
        <select className="input mt-1 min-h-11" value={terminal} onChange={(event) => setTerminal(event.target.value)} required disabled={Boolean((terminalError || noTerminalAvailable) && navigator.onLine)}>
          <option value="">Selecciona terminal</option>
          {terminalOptions.map((item) => <option key={item.id} value={item.nombre}>{item.nombre}</option>)}
        </select>
      </label>
    </div>
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    <button className="min-h-12 w-full rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50 sm:w-auto" type="submit" disabled={saving || !terminal.trim() || Boolean((terminalError || noTerminalAvailable || !terminalsLoaded) && navigator.onLine)}>
      {saving ? "Procesando…" : "Registrar y generar QR"}
    </button>
  </form>;
}
