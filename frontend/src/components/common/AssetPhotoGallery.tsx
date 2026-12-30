import { useEffect, useState } from "react";
import { deleteAssetPhoto, listAssetPhotos, type StoredAssetPhoto } from "../../utils/assetPhotoStore";
import { deleteEvidence, downloadEvidence, fetchEvidence, subscribeToOperationalUpdates, uploadEvidence, type EvidenceRecord } from "../../services/api";
import { useAuth } from "../../context/AuthContext";

interface AssetPhotoGalleryProps {
  assetId: string;
  assetLabel: string;
  readOnly?: boolean;
  allowCollaborationUpload?: boolean;
}

async function compressPhoto(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1000 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No se pudo preparar la imagen.");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("No se pudo comprimir la imagen.")), "image/jpeg", 0.78));
}

function AssetPhotoGallery({ assetId, assetLabel, readOnly = false, allowCollaborationUpload = false }: AssetPhotoGalleryProps) {
  const { user } = useAuth();
  const canUpload = !readOnly && (
    user?.rol === "Administrador" || user?.rol === "Supervisor" || user?.rol === "Tecnico"
    || (allowCollaborationUpload && ["Auxiliar", "Coordinador", "Jefe"].includes(user?.rol ?? ""))
  );
  const canDelete = !readOnly && (user?.rol === "Administrador" || user?.rol === "Supervisor");
  const [photos, setPhotos] = useState<StoredAssetPhoto[]>([]);
  const [serverEvidence, setServerEvidence] = useState<(EvidenceRecord & { blob: Blob })[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const target = getEvidenceTarget(assetId);

  useEffect(() => {
    let active = true;
    setError("");
    setPhotos([]);
    setServerEvidence([]);
    listAssetPhotos(assetId).then((items) => { if (active) setPhotos(items); }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : "No fue posible cargar la evidencia local.");
    });
    async function loadServerEvidence() {
      try {
        const items = await fetchEvidence(target.type, target.id);
        const downloaded = await Promise.all(items.map(async (item) => ({ ...item, blob: await downloadEvidence(item.id) })));
        if (active) setServerEvidence(downloaded);
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? `No se pudo cargar evidencia del servidor: ${loadError.message}` : "No se pudo cargar evidencia del servidor.");
      }
    }
    void loadServerEvidence();
    const unsubscribe = subscribeToOperationalUpdates(() => { void loadServerEvidence(); });
    return () => { active = false; unsubscribe(); };
  }, [assetId, target.id, target.type]);

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError("");
    try {
      for (const file of Array.from(files)) {
        if (file.type.startsWith("image/")) {
          const compressed = await compressPhoto(file);
          const uploaded = await uploadEvidence(target.type, target.id, new File([compressed], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" }));
          setServerEvidence((current) => [{ ...uploaded, blob: compressed }, ...current]);
        } else {
          const uploaded = await uploadEvidence(target.type, target.id, file);
          setServerEvidence((current) => [{ ...uploaded, blob: file }, ...current]);
        }
      }
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "No se pudo guardar la evidencia en el servidor.");
    } finally {
      setBusy(false);
    }
  }

  async function removeLocalPhoto(photo: StoredAssetPhoto) {
    try {
      await deleteAssetPhoto(photo.id);
      setPhotos((current) => current.filter((item) => item.id !== photo.id));
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "No se pudo eliminar la evidencia local.");
    }
  }

  async function removeServerEvidence(evidence: EvidenceRecord) {
    try {
      await deleteEvidence(evidence.id);
      setServerEvidence((current) => current.filter((item) => item.id !== evidence.id));
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "No se pudo eliminar la evidencia del servidor.");
    }
  }

  const evidenceCount = photos.length + serverEvidence.length;
  return (
    <section className="border-t border-slate-200 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h3 className="text-sm font-bold text-slate-900">Documentos y evidencias · {evidenceCount}</h3><p className="mt-1 text-xs text-slate-500">JPG, PNG, WEBP, PDF, XLSX o CSV · máximo 10 MB por archivo</p></div>
        {canUpload && <label className="cursor-pointer border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">{busy ? "Guardando..." : "Agregar documento"}<input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,.xlsx,.csv" multiple disabled={busy} onChange={(event) => { void addFiles(event.target.files); event.currentTarget.value = ""; }} /></label>}
      </div>
      {error && <p role="alert" className="mt-3 text-xs text-red-700">{error}</p>}
      {evidenceCount > 0 && <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {serverEvidence.map((item) => <EvidenceTile key={`server-${item.id}`} label={item.nombre} blob={item.blob} onRemove={canDelete ? () => { void removeServerEvidence(item); } : undefined} />)}
        {photos.map((photo) => <EvidenceTile key={`local-${photo.id}`} label={photo.label} blob={photo.blob} onRemove={canDelete ? () => { void removeLocalPhoto(photo); } : undefined} />)}
      </div>}
      {!evidenceCount && <p className="mt-3 text-xs text-slate-400">Aún no hay evidencias para {assetLabel}.</p>}
    </section>
  );
}

function EvidenceTile({ label, blob, onRemove }: { label: string; blob: Blob; onRemove?: () => void }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);
  return <figure className="relative min-w-0 border border-slate-200">
    {blob.type === "application/pdf"
      ? <a href={url} target="_blank" rel="noreferrer" className="grid aspect-[4/3] place-items-center bg-slate-50 text-sm font-semibold text-blue-700">Abrir PDF</a>
      : blob.type.startsWith("image/")
        ? <img src={url} alt={label} className="aspect-[4/3] w-full object-cover" />
        : <a href={url} download={label} className="grid aspect-[4/3] place-items-center bg-slate-50 text-sm font-semibold text-blue-700">Descargar documento</a>}
    <figcaption className="truncate px-2 py-2 text-xs text-slate-600">{label}</figcaption>
    {onRemove && <button type="button" className="absolute right-1 top-1 bg-white/95 px-2 py-1 text-xs text-red-700" aria-label={`Eliminar ${label}`} onClick={onRemove}>Eliminar</button>}
  </figure>;
}

function getEvidenceTarget(assetId: string) {
  const separator = assetId.indexOf(":");
  if (separator < 0) return { type: "DISCO", id: assetId };
  const kind = assetId.slice(0, separator).toUpperCase();
  const type = kind === "DISK" ? "DISCO" : kind === "RECORDER" ? "GRABADOR" : kind === "CAMERA" ? "CAMARA" : kind;
  return { type, id: assetId.slice(separator + 1) };
}

export default AssetPhotoGallery;
