import { Link } from "react-router-dom";

interface StatCardProps {
  title: string;
  value: string;
  detail: string;
  icon: string;
  color: "emerald" | "amber" | "red" | "orange";
  to: string;
}

const colors = {
  emerald: "border-l-emerald-500 bg-emerald-50/40 text-emerald-600",
  amber: "border-l-amber-500 bg-amber-50/40 text-amber-600",
  red: "border-l-red-500 bg-red-50/40 text-red-600",
  orange: "border-l-orange-500 bg-orange-50/40 text-orange-600",
};

function StatCard({ title, value, detail, icon, color, to }: StatCardProps) {
  return (
    <Link to={to} className={`group rounded-xl border border-slate-200 border-l-4 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg ${colors[color].split(" ").slice(0, 1).join(" ")}`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">{value}</p>
          <p className="mt-1 text-xs text-slate-400">{detail}</p>
        </div>
        <span className={`text-2xl ${colors[color].split(" ").slice(-1)[0]}`} aria-hidden="true">{icon}</span>
      </div>
      <p className="mt-4 text-xs font-semibold text-blue-600 opacity-0 transition-opacity group-hover:opacity-100">Ver sección →</p>
    </Link>
  );
}

export default StatCard;
