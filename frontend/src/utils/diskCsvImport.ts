import type { DiskRecord } from "../context/OperationsContext";

export interface DiskImportRow {
  line: number;
  disk: DiskRecord;
  errors: string[];
}

const numericFields = ["capacidadGb", "vidaUtilAnios", "temperaturaC", "horasUso", "sectoresDanados", "periodoRevisionDias", "costoCompra"] as const;
const integerFields = new Set(["capacidadGb", "vidaUtilAnios", "temperaturaC", "horasUso", "sectoresDanados", "periodoRevisionDias"]);
const dateFields = ["fechaCompra", "fechaInstalacion", "fechaGarantia", "fechaRetiro", "ultimaRevision", "proximaRevision"] as const;
const statuses = new Set(["Nuevo", "Operativo", "En observacion", "Proximo a reemplazo", "Retirado", "Destruido"]);
const smartStatuses = new Set(["Excelente", "Bueno", "Advertencia", "Critico"]);
const templateHeaders = [
  "clave", "marca", "modelo", "capacidadGb", "numeroSerie", "unidad", "terminal", "edificio", "cuarto",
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

function readCsv(text: string): string[][] {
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
    } else if (character === ",") {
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

export function parseDiskCsv(text: string, existingDisks: DiskRecord[]): DiskImportRow[] {
  return parseDiskRows(readCsv(text), existingDisks);
}

export function parseDiskRows(rows: string[][], existingDisks: DiskRecord[]): DiskImportRow[] {
  if (rows.length < 2) throw new Error("El archivo CSV debe incluir encabezados y al menos un registro.");
  if (rows.length > 251) throw new Error("El límite es de 250 discos por importación.");

  const fields = rows[0].map((header) => headerAliases[normalizeHeader(header)]);
  const keyIndex = fields.indexOf("clave");
  const statusIndex = fields.indexOf("estado");
  if (keyIndex < 0 || statusIndex < 0) throw new Error("El archivo debe incluir las columnas obligatorias clave y estado.");
  const unknownHeaders = rows[0].flatMap((header, index) => header.trim() && !fields[index] ? [header.trim()] : []);

  const seenKeys = new Set(existingDisks.map((disk) => disk.clave.trim().toLocaleLowerCase("es-MX")));
  const seenSerials = new Set(existingDisks.map((disk) => disk.numeroSerie.trim().toLocaleLowerCase("es-MX")).filter(Boolean));
  return rows.slice(1).map((cells, rowIndex) => {
    const errors: string[] = [];
    if (unknownHeaders.length) errors.push(`Columnas no reconocidas: ${unknownHeaders.join(", ")}.`);
    const values: Partial<DiskRecord> = {};
    fields.forEach((field, index) => {
      if (!field) return;
      const rawValue = cells[index] ?? "";
      if (numericFields.includes(field as typeof numericFields[number])) {
        (values as Record<string, unknown>)[field] = parseNumber(rawValue, field, errors);
      } else {
        (values as Record<string, unknown>)[field] = rawValue;
      }
    });

    for (const field of dateFields) {
      const value = values[field];
      if (typeof value === "string" && value && !validDate(value)) errors.push(`${field}: usa el formato AAAA-MM-DD.`);
    }
    const key = String(values.clave ?? "").trim();
    const normalizedKey = key.toLocaleLowerCase("es-MX");
    if (!key) errors.push("clave: es obligatoria.");
    else if (seenKeys.has(normalizedKey)) errors.push(`clave: "${key}" ya está registrada o repetida en el archivo.`);
    if (key) seenKeys.add(normalizedKey);

    const serial = String(values.numeroSerie ?? "").trim();
    const normalizedSerial = serial.toLocaleLowerCase("es-MX");
    if (serial && seenSerials.has(normalizedSerial)) errors.push(`numeroSerie: "${serial}" ya está registrado o repetido en el archivo.`);
    if (serial) seenSerials.add(normalizedSerial);

    const status = String(values.estado ?? "").trim();
    if (!status || !statuses.has(status)) errors.push("estado: selecciona un estado válido del inventario.");
    const smart = String(values.smart ?? "Bueno").trim() || "Bueno";
    if (!smartStatuses.has(smart)) errors.push("smart: selecciona Excelente, Bueno, Advertencia o Critico.");
    const disk: DiskRecord = {
      id: `csv-${rowIndex + 2}`,
      clave: key,
      marca: String(values.marca ?? ""),
      modelo: String(values.modelo ?? ""),
      capacidadGb: Number(values.capacidadGb ?? 0),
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
    return { line: rowIndex + 2, disk, errors };
  });
}

export function diskCsvTemplate(): string {
  return `${templateHeaders.join(",")}\r\n`;
}
