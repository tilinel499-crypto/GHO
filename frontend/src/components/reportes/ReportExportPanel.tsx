export interface ReportExportPanelProps {
  onExportPdf?: () => void;
  onExportExcel?: () => void;
  onExportCsv?: () => void;
  disabled?: boolean;
}

export function ReportExportPanel({ onExportPdf, onExportExcel, onExportCsv, disabled = false }: ReportExportPanelProps) {
  const actions = [
    onExportPdf ? { label: "PDF", action: onExportPdf } : null,
    onExportExcel ? { label: "Excel", action: onExportExcel } : null,
    onExportCsv ? { label: "CSV", action: onExportCsv } : null,
  ].filter((item): item is { label: string; action: () => void } => item !== null);

  return <div className="flex flex-wrap gap-2">
    {actions.map((item) => <button
      key={item.label}
      type="button"
      disabled={disabled}
      onClick={item.action}
      className="min-h-10 border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:border-blue-400 disabled:opacity-50"
    >{item.label}</button>)}
  </div>;
}