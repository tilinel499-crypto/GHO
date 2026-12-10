type Status = "Óptimo" | "Por revisar" | "Vencido" | "Con incidencia";

const styles: Record<Status, string> = {
  Óptimo: "bg-emerald-50 text-emerald-700",
  "Por revisar": "bg-amber-50 text-amber-700",
  Vencido: "bg-red-50 text-red-700",
  "Con incidencia": "bg-orange-50 text-orange-700",
};

function Badge({ status }: { status: Status }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${styles[status]}`}>{status}</span>;
}

export default Badge;
