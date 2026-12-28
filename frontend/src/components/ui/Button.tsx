import type { ButtonHTMLAttributes, ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "success" | "danger" | "warning";
  size?: "sm" | "md" | "lg";
  icon?: ReactNode;
}

const variants = {
  primary: "bg-[#0b477e] text-white shadow-sm shadow-slate-900/15 hover:bg-[#083864]",
  secondary: "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900",
  success: "bg-[#08764d] text-white shadow-sm shadow-emerald-950/10 hover:bg-[#06613f]",
  danger: "bg-rose-700 text-white shadow-sm shadow-rose-950/10 hover:bg-rose-800",
  warning: "bg-amber-400 text-slate-950 shadow-sm shadow-amber-950/10 hover:bg-amber-300",
};

const sizes = {
  sm: "px-3 py-2 text-xs",
  md: "px-4 py-2.5 text-sm",
  lg: "px-5 py-3 text-sm",
};

function Button({ variant = "primary", size = "md", icon, children, className = "", ...props }: ButtonProps) {
  return (
    <button className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-200 hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 ${variants[variant]} ${sizes[size]} ${className}`} {...props}>
      {icon}
      {children}
    </button>
  );
}

export default Button;
