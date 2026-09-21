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
    negative: "bg-card",
    accent: "bg-gradient-accent",
  }[tone];

  const valueClass = {
    default: "text-foreground",
    positive: "text-success-foreground",
    negative: "text-destructive",
    accent: "text-primary-foreground",
  }[tone];

  const labelClass =
    tone === "default"
      ? "text-muted-foreground"
      : tone === "negative" ? "text-muted-foreground" : "text-primary-foreground/80";

  const iconClass =
    tone === "default"
      ? "text-primary"
      : tone === "negative" ? "text-destructive" : "text-primary-foreground/90";

  return (
    <div
      className={cn(
        "relative min-w-0 overflow-hidden rounded-lg border border-border p-4 shadow-card",
        gradient,
      )}
    >
      <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-foreground/5 blur-2xl" />
      <div className="flex items-center justify-between">
        <p className={cn("text-[10px] font-semibold uppercase tracking-wider", labelClass)}>
          {label}
        </p>
        {Icon && (
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-foreground/10 backdrop-blur">
            <Icon className={cn("h-4 w-4", iconClass)} />
          </div>
        )}
      </div>
      <p className={cn("mt-3 break-words text-xl font-bold tracking-tight tabular-nums sm:text-2xl", valueClass)}>
        {value}
      </p>
      {hint && (
        <p className={cn("mt-1 text-xs", tone === "default" || tone === "negative" ? "text-muted-foreground" : "text-primary-foreground/70")}> 
          {hint}
        </p>
      )}
    </div>
  );
}
