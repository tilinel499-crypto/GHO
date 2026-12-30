export type DailyOperationField =
  | "unit"
  | "tray"
  | "diskDown"
  | "physicalVerification"
  | "diskUp"
  | "position"
  | "driver"
  | "destination"
  | "storageLocation"
  | "observationDetail";

export interface DailyOperationDraft {
  selectedUnit: boolean;
  unitHasTrays: boolean;
  activeTrayCount: number;
  selectedTray: boolean;
  diskDownId: string;
  diskDownAssigned: boolean;
  physicalDiskDownConfirmed: boolean;
  diskUpId: string;
  diskUpAvailable: boolean;
  diskPosition: "D1" | "D2" | "";
  expectedTrayPosition: "D1" | "D2" | "";
  driver: string;
  destination: string;
  storageLocation: string;
  observation: string;
  observationDetail: string;
}

export interface DailyOperationValidationIssue {
  field: DailyOperationField;
  inputId: string;
  message: string;
}

export function isValidCaptureUnitKey(value: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9._/-]{0,49}$/.test(value);
}

export function validateDailyOperationDraft(draft: DailyOperationDraft): DailyOperationValidationIssue[] {
  const issues: DailyOperationValidationIssue[] = [];
  const addIssue = (field: DailyOperationField, inputId: string, message: string) => {
    issues.push({ field, inputId, message });
  };

  if (!draft.selectedUnit) {
    addIssue("unit", "daily-operation-unit", "Selecciona un autobús del catálogo o registra su número de unidad.");
  } else {
    if (draft.unitHasTrays) {
      if (draft.activeTrayCount === 0) {
        addIssue("tray", "daily-operation-tray", "Este autobús no tiene bandejas activas. Solicita regularizar el catálogo antes de continuar.");
      } else if (!draft.selectedTray) {
        addIssue("tray", "daily-operation-tray", "Selecciona o escanea la bandeja física del autobús.");
      } else if (!draft.diskDownId) {
        addIssue("diskDown", "daily-operation-disk-down", "Busca y selecciona por serie el disco instalado en esta bandeja.");
      }
    } else if (!draft.diskDownId) {
      addIssue("diskDown", "daily-operation-disk-down", "Selecciona el disco que está instalado actualmente.");
    }

    if (draft.diskDownId && !draft.diskDownAssigned && !draft.physicalDiskDownConfirmed) {
      addIssue("physicalVerification", "daily-operation-physical-verification", "Confirma que verificaste físicamente la serie del disco que está instalado.");
    }

    if (!draft.diskUpId) {
      addIssue("diskUp", "daily-operation-disk-up", "Selecciona el disco disponible que se instalará.");
    } else if (!draft.diskUpAvailable) {
      addIssue("diskUp", "daily-operation-disk-up", "Este disco ya no aparece disponible. Actualiza el inventario y selecciona otro.");
    } else if (draft.diskDownId && draft.diskDownId === draft.diskUpId) {
      addIssue("diskUp", "daily-operation-disk-up", "El mismo disco no puede registrarse como el que baja y el que sube.");
    }
  }

  if (!draft.diskPosition) {
    addIssue("position", "daily-operation-position", "Selecciona la posición D1 o D2.");
  } else if (draft.expectedTrayPosition && draft.diskPosition !== draft.expectedTrayPosition) {
    addIssue("position", "daily-operation-position", `La posición debe coincidir con la bandeja: ${draft.expectedTrayPosition}.`);
  }

  if (!draft.driver.trim()) {
    addIssue("driver", "daily-operation-driver", "Escribe el nombre del chofer a cargo.");
  }
  if (!draft.destination.trim()) {
    addIssue("destination", "daily-operation-destination", "Escribe el destino del autobús.");
  }
  if (!draft.storageLocation.trim()) {
    addIssue("storageLocation", "daily-operation-storage-location", "Indica dónde quedará físicamente el disco que baja.");
  }
  if (draft.observation === "OTRA" && !draft.observationDetail.trim()) {
    addIssue("observationDetail", "daily-operation-observation-detail", "Describe brevemente la otra observación.");
  }

  return issues;
}
