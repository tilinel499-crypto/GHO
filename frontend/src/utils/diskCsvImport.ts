import type { DiskRecord } from "../context/OperationsContext";

export interface DiskImportRow {
  line: number;
  disk: DiskRecord;
  errors: string[];
  action: "create" | "update" | "unchanged";
  existingDiskId?: string;
  providedFields: (keyof DiskRecord)[];
}

export type DiskImportField = keyof DiskRecord;
export type DiskImportMapping = Array<DiskImportField | "">;

export const diskImportFields: Array<{ key: DiskImportField; label: string }> = [
  { key: "clave", label: "Clave interna" },
  { key: "marca", label: "Marca" },
  { key: "modelo", label: "Modelo" },
  { key: "capacidadGb", label: "Capacidad (GB)" },
  { key: "tipoDisco", label: "Tipo (HDD/SSD)" },
  { key: "numeroSerie", label: "Número de serie" },
  { key: "unidad", label: "Unidad" },
  { key: "terminal", label: "Terminal actual (ubicación)" },
  { key: "edificio", label: "Edificio" },
  { key: "cuarto", label: "Cuarto" },
  { key: "rack", label: "Rack" },
  { key: "dvr", label: "DVR / NVR" },
  { key: "bahia", label: "Bahía" },
  { key: "fechaCompra", label: "Fecha de compra" },
  { key: "fechaInstalacion", label: "Fecha de instalación" },
  { key: "fechaGarantia", label: "Fecha de garantía" },
  { key: "vidaUtilAnios", label: "Vida útil (años)" },
  { key: "fechaRetiro", label: "Fecha de retiro" },
  { key: "motivoRetiro", label: "Motivo de retiro" },
  { key: "estado", label: "Estado" },
  { key: "temperaturaC", label: "Temperatura (°C)" },
  { key: "horasUso", label: "Horas de uso" },
  { key: "smart", label: "Estado SMART" },
  { key: "sectoresDanados", label: "Sectores dañados" },
  { key: "ultimaRevision", label: "Última revisión" },
  { key: "proximaRevision", label: "Próxima revisión" },
  { key: "periodoRevisionDias", label: "Periodo de revisión (días)" },
  { key: "responsableRevision", label: "Responsable de revisión" },
  { key: "resultadoRevision", label: "Resultado de revisión" },
  { key: "proveedor", label: "Proveedor" },
  { key: "factura", label: "Factura" },
  { key: "costoCompra", label: "Costo de compra" },
];

const numericFields = ["capacidadGb", "vidaUtilAnios", "temperaturaC", "horasUso", "sectoresDanados", "periodoRevisionDias", "costoCompra"] as const;
const integerFields = new Set(["capacidadGb", "vidaUtilAnios", "temperaturaC", "horasUso", "sectoresDanados", "periodoRevisionDias"]);
const dateFields = ["fechaCompra", "fechaInstalacion", "fechaGarantia", "fechaRetiro", "ultimaRevision", "proximaRevision"] as const;
const statuses = new Set(["Nuevo", "Operativo", "En observacion", "Proximo a reemplazo", "Retirado", "Destruido"]);
const smartStatuses = new Set(["Excelente", "Bueno", "Advertencia", "Critico"]);
const templateHeaders = [
  "clave", "marca", "modelo", "capacidadGb", "tipoDisco", "numeroSerie", "unidad", "terminal", "edificio", "cuarto",
  "rack", "dvr", "bahia", "fechaCompra", "fechaInstalacion", "fechaGarantia", "vidaUtilAnios",
  "fechaRetiro", "motivoRetiro", "estado", "temperaturaC", "horasUso", "smart", "sectoresDanados",
  "ultimaRevision", "proximaRevision", "periodoRevisionDias", "responsableRevision", "resultadoRevision",
  "proveedor", "factura", "costoCompra",
];
const headerAliases: Record<string, keyof DiskRecord> = {
  clave: "clave",
  marca: "marca",
  modelo: "modelo",
  capacidadgb: "capacidadGb",
  tipodisco: "tipoDisco",
  numeroserie: "numeroSerie",
  unidad: "unidad",
  terminal: "terminal",
  edificio: "edificio",
  cuarto: "cuarto",
  rack: "rack",
  dvr: "dvr",
  grabador: "dvr",
  bahia: "bahia",
  fechacompra: "fechaCompra",
  fechainstalacion: "fechaInstalacion",
  fechagarantia: "fechaGarantia",
  vidautilanios: "vidaUtilAnios",
  fecharetiro: "fechaRetiro",
  motivoretiro: "motivoRetiro",
  estado: "estado",
  temperaturac: "temperaturaC",
  horasuso: "horasUso",
  smart: "smart",
  sectoresdanados: "sectoresDanados",
  ultimarevision: "ultimaRevision",
  proximarevision: "proximaRevision",
  periodorevisiondias: "periodoRevisionDias",
  responsablerevision: "responsableRevision",
  resultadorevision: "resultadoRevision",
  proveedor: "proveedor",
  factura: "factura",
  costocompra: "costoCompra",
};

function normalizeHeader(value: string) {
  return value.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function suggestDiskImportMapping(headers: string[]): DiskImportMapping {
  return headers.map((header) => headerAliases[normalizeHeader(header)] ?? "");
}

function readDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quoted) {
      if (character === '"' && source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"' && cell.length === 0) {
      quoted = true;
    } else if (character === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && source[index + 1] === "\n") index += 1;
      row.push(cell.trim());
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }
  if (quoted) throw new Error("El CSV contiene una comilla sin cerrar.");
  row.push(cell.trim());
  if (row.some((value) => value !== "")) rows.push(row);
  return rows;
}

function parseNumber(value: string, field: string, errors: string[]): number {
  if (!value) return 0;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) {
    errors.push(`${field}: debe ser un número igual o mayor a cero.`);
    return 0;
  }
  if (integerFields.has(field) && !Number.isInteger(number)) {
    errors.push(`${field}: debe ser un número entero.`);
    return 0;
  }
  if (field === "periodoRevisionDias" && (number < 1 || number > 3650)) {
    errors.push("periodoRevisionDias: debe estar entre 1 y 3650 días.");
    return 0;
  }
  return number;
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function parseDiskCsv(text: string, existingDisks: DiskRecord[], mode: "create" | "compare" = "create"): DiskImportRow[] {
  return parseDiskRows(readDelimited(text, ","), existingDisks, mode);
}

export function readDiskCsvRows(text: string): string[][] {
  return readDelimited(text, ",");
}

export function readDiskPasteRows(text: string): string[][] {
  const delimiter = text.includes("\t") ? "\t" : ",";
  return readDelimited(text, delimiter);
}

export function parseDiskRows(
  rows: string[][],
  existingDisks: DiskRecord[],
  mode: "create" | "compare" = "create",
  mapping?: DiskImportMapping,
): DiskImportRow[] {
  if (rows.length < 2) throw new Error("El archivo CSV debe incluir encabezados y al menos un registro.");
  if (rows.length > 251) throw new Error("El límite es de 250 discos por importación.");

  const fields = mapping
    ? rows[0].map((_, index) => mapping[index] || undefined)
    : rows[0].map((header) => headerAliases[normalizeHeader(header)]);
  const keyIndex = fields.indexOf("clave");
  const statusIndex = fields.indexOf("estado");
  if (keyIndex < 0 || statusIndex < 0) throw new Error("El archivo debe incluir las columnas obligatorias clave y estado.");
  const unknownHeaders = mapping ? [] : rows[0].flatMap((header, index) => header.trim() && !fields[index] ? [header.trim()] : []);
  const repeatedFields = fields.filter((field): field is DiskImportField => Boolean(field))
    .filter((field, index, mapped) => mapped.indexOf(field) !== index);

  const existingByKey = new Map<string, DiskRecord>(
    existingDisks.map((disk) => [disk.clave.trim().toLocaleLowerCase("es-MX"), disk]),
  );
  const existingBySerial = new Map<string, DiskRecord>(existingDisks.flatMap((disk) => {
    const serial = disk.numeroSerie.trim().toLocaleLowerCase("es-MX");
    return serial ? [[serial, disk] as [string, DiskRecord]] : [];
  }));
  const seenKeys = new Set<string>();
  const seenSerials = new Set<string>();
  return rows.slice(1).map((cells, rowIndex) => {
    const errors: string[] = [];
    if (unknownHeaders.length) errors.push(`Columnas no reconocidas: ${unknownHeaders.join(", ")}.`);
    if (repeatedFields.length) errors.push(`Campos asignados más de una vez: ${[...new Set(repeatedFields)].join(", ")}.`);
    const key = String(cells[keyIndex] ?? "").trim();
    const normalizedKey = key.toLocaleLowerCase("es-MX");
    const matchedDisk = mode === "compare" ? existingByKey.get(normalizedKey) : undefined;
    const values: Partial<DiskRecord> = {};
    const providedFields: (keyof DiskRecord)[] = [];
    fields.forEach((field, index) => {
      if (!field) return;
      const rawValue = cells[index] ?? "";
      if (mode === "compare" && matchedDisk && numericFields.includes(field as typeof numericFields[number]) && !rawValue.trim()) return;
      if (numericFields.includes(field as typeof numericFields[number])) {
        (values as Record<string, unknown>)[field] = parseNumber(rawValue, field, errors);
      } else {
        (values as Record<string, unknown>)[field] = rawValue;
      }
      providedFields.push(field);
    });

    for (const field of dateFields) {
      const value = values[field];
      if (typeof value === "string" && value && !validDate(value)) errors.push(`${field}: usa el formato AAAA-MM-DD.`);
    }
    if (!key) errors.push("clave: es obligatoria.");
    else if (seenKeys.has(normalizedKey)) errors.push(`clave: "${key}" está repetida en el archivo.`);
    else if (mode === "create" && existingByKey.has(normalizedKey)) errors.push(`clave: "${key}" ya está registrada.`);
    if (key) seenKeys.add(normalizedKey);

    const serial = String(values.numeroSerie ?? "").trim();
    const normalizedSerial = serial.toLocaleLowerCase("es-MX");
    if (serial && seenSerials.has(normalizedSerial)) errors.push(`numeroSerie: "${serial}" está repetido en el archivo.`);
    else if (serial && mode === "create" && existingBySerial.has(normalizedSerial)) errors.push(`numeroSerie: "${serial}" ya está registrado.`);
    if (mode === "compare" && serial && existingBySerial.has(normalizedSerial)
      && existingBySerial.get(normalizedSerial)?.id !== matchedDisk?.id) {
      errors.push(`numeroSerie: "${serial}" pertenece a otro disco; la clave de control no coincide.`);
    }
    if (serial) seenSerials.add(normalizedSerial);

    const status = String(values.estado ?? "").trim();
    if (!status || !statuses.has(status)) errors.push("estado: selecciona un estado válido del inventario.");
    const smart = String(values.smart ?? "Bueno").trim() || "Bueno";
    if (!smartStatuses.has(smart)) errors.push("smart: selecciona Excelente, Bueno, Advertencia o Critico.");
    const diskType = String(values.tipoDisco ?? "HDD").trim().toUpperCase() || "HDD";
    if (diskType !== "HDD" && diskType !== "SSD") errors.push("tipoDisco: selecciona HDD o SSD.");
    const parsedDisk: DiskRecord = {
      id: `csv-${rowIndex + 2}`,
      clave: key,
      marca: String(values.marca ?? ""),
      modelo: String(values.modelo ?? ""),
      capacidadGb: Number(values.capacidadGb ?? 0),
      tipoDisco: diskType === "SSD" ? "SSD" : "HDD",
      numeroSerie: serial,
      unidad: String(values.unidad ?? ""),
      terminal: String(values.terminal ?? ""),
      edificio: String(values.edificio ?? ""),
      cuarto: String(values.cuarto ?? ""),
      rack: String(values.rack ?? ""),
      dvr: String(values.dvr ?? ""),
      bahia: String(values.bahia ?? ""),
      fechaCompra: String(values.fechaCompra ?? ""),
      fechaInstalacion: String(values.fechaInstalacion ?? ""),
      fechaGarantia: String(values.fechaGarantia ?? ""),
      vidaUtilAnios: Number(values.vidaUtilAnios ?? 4),
      fechaRetiro: String(values.fechaRetiro ?? ""),
      motivoRetiro: String(values.motivoRetiro ?? ""),
      estado: (status || "Nuevo") as DiskRecord["estado"],
      temperaturaC: Number(values.temperaturaC ?? 0),
      horasUso: Number(values.horasUso ?? 0),
      smart: smart as DiskRecord["smart"],
      sectoresDanados: Number(values.sectoresDanados ?? 0),
      ultimaRevision: String(values.ultimaRevision ?? ""),
      proximaRevision: String(values.proximaRevision ?? ""),
      periodoRevisionDias: String(values.periodoRevisionDias ?? "").trim() ? Number(values.periodoRevisionDias) : undefined,
      responsableRevision: String(values.responsableRevision ?? ""),
      resultadoRevision: String(values.resultadoRevision ?? ""),
      proveedor: String(values.proveedor ?? ""),
      factura: String(values.factura ?? ""),
      costoCompra: Number(values.costoCompra ?? 0),
    };
    const disk = matchedDisk
      ? { ...matchedDisk, ...Object.fromEntries(providedFields.map((field) => [field, parsedDisk[field]])), id: matchedDisk.id }
      : parsedDisk;
    const hasChanges = matchedDisk && providedFields.some((field) => disk[field] !== matchedDisk[field]);
    return {
      line: rowIndex + 2,
      disk,
      errors,
      action: matchedDisk ? hasChanges ? "update" : "unchanged" : "create",
      existingDiskId: matchedDisk?.id,
      providedFields,
    };
  });
}

export function diskCsvTemplate(): string {
  return `${templateHeaders.join(",")}\r\n`;
}

export function resolveScannedDisk(value: string, disks: DiskRecord[]): DiskRecord | undefined {
  let token = value.trim();
  if (!token) return undefined;
  try {
    const url = new URL(token);
    token = url.searchParams.get("disco") ?? url.searchParams.get("disk") ?? url.searchParams.get("clave") ?? url.searchParams.get("serial") ?? token;
  } catch {
    // Scanner values may be plain identifiers rather than URLs.
  }
  const normalized = token.trim().toLocaleLowerCase("es-MX");
  const exactMatches = disks.filter((disk) => [disk.id, disk.clave, disk.numeroSerie]
    .some((candidate) => candidate.trim().toLocaleLowerCase("es-MX") === normalized));
  if (exactMatches.length > 0) return exactMatches.length === 1 ? exactMatches[0] : undefined;

  const compactToken = normalized.replace(/[\s._-]+/g, "");
  const normalizedMatches = disks.filter((disk) => [disk.id, disk.clave, disk.numeroSerie]
    .some((candidate) => candidate.trim().toLocaleLowerCase("es-MX").replace(/[\s._-]+/g, "") === compactToken));
  return normalizedMatches.length === 1 ? normalizedMatches[0] : undefined;
}
