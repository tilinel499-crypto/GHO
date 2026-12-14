import type { ButtonHTMLAttributes, ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "success" | "danger" | "warning";
  size?: "sm" | "md" | "lg";
  icon?: ReactNode;
}

const variants = {
  primary: "bg-gradient-to-r from-orange-300 to-rose-400 text-stone-950 shadow-lg shadow-orange-950/15 hover:from-orange-200 hover:to-rose-300",
  secondary: "border border-stone-900/10 bg-white/80 text-stone-700 hover:border-orange-300 hover:bg-orange-50 hover:text-stone-900",
  success: "bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-lg shadow-emerald-950/15 hover:from-emerald-500 hover:to-teal-400",
  danger: "bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-lg shadow-rose-950/25 hover:from-rose-500 hover:to-red-500",
  warning: "bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 shadow-lg shadow-amber-950/20 hover:from-amber-300 hover:to-orange-300",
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
