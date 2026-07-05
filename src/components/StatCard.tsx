import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

interface Props {
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon;
  tone?: "default" | "positive" | "negative" | "accent";
}

export function StatCard({ label, value, hint, icon: Icon, tone = "default" }: Props) {
  const gradient = {
    default: "bg-gradient-surface",
    positive: "bg-gradient-success",
    negative: "bg-gradient-warning",
    accent: "bg-gradient-accent",
  }[tone];

  const valueClass = {
    default: "text-foreground",
    positive: "text-white",
    negative: "text-white",
    accent: "text-white",
  }[tone];

  const labelClass =
    tone === "default"
      ? "text-muted-foreground"
      : "text-white/80";

  const iconClass =
    tone === "default"
      ? "text-primary"
      : "text-white/90";

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-white/10 p-4 shadow-card",
        gradient,
      )}
    >
      <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-white/5 blur-2xl" />
      <div className="flex items-center justify-between">
        <p className={cn("text-[10px] font-semibold uppercase tracking-wider", labelClass)}>
          {label}
        </p>
        {Icon && (
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 backdrop-blur">
            <Icon className={cn("h-4 w-4", iconClass)} />
          </div>
        )}
      </div>
      <p className={cn("mt-3 text-2xl font-bold tracking-tight tabular-nums", valueClass)}>
        {value}
      </p>
      {hint && (
        <p className={cn("mt-1 text-xs", tone === "default" ? "text-muted-foreground" : "text-white/70")}>
          {hint}
        </p>
      )}
    </div>
  );
}
