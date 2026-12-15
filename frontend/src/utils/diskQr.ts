import type { DiskRecord } from "../context/OperationsContext";
import { resolveScannedDisk } from "./diskCsvImport";

export function createDiskCaptureQrUrl(diskId: string, appBaseUrl?: string): string {
  const configuredBaseUrl = (import.meta as ImportMeta & { env?: { VITE_PUBLIC_APP_URL?: string } }).env?.VITE_PUBLIC_APP_URL?.trim();
  const url = new URL("/operacion-diaria", appBaseUrl || configuredBaseUrl || window.location.origin);
  url.searchParams.set("discoId", diskId);
  return url.toString();
}

export function resolveDiskCaptureQr(value: string, disks: DiskRecord[]): DiskRecord | undefined {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return resolveScannedDisk(value, disks);
  }
  if (!["http:", "https:"].includes(url.protocol) || url.hash) {
    return undefined;
  }
  const isOperationQr = url.pathname === "/operacion-diaria";
  const isTechnicalReviewQr = url.pathname === "/revisiones/nueva";
  const isLegacyQr = url.pathname === "/captura-operacion";
  const parameter = isOperationQr ? "discoId" : isTechnicalReviewQr ? "disk" : isLegacyQr ? "disco" : null;
  if (!parameter || [...url.searchParams.keys()].some((key) => key !== parameter)) {
    return undefined;
  }
  const diskIds = url.searchParams.getAll(parameter);
  if (diskIds.length !== 1) return undefined;
  return disks.find((disk) => disk.id === diskIds[0]);
}
