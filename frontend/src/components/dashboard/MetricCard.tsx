export type MetricTone = "success" | "warning" | "danger" | "info";

export interface MetricCardProps {
  title: string;
  value: string | number;
  tone?: MetricTone;
  helperText?: string;
}

export function MetricCard(_props: MetricCardProps) {
  return null;
}