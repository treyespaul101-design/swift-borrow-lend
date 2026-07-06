import type { LucideIcon } from "lucide-react";
import { Construction } from "lucide-react";

interface Props {
  title: string;
  description?: string;
  icon?: LucideIcon;
}

export function PlaceholderPage({ title, description, icon: Icon = Construction }: Props) {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="glass-card rounded-2xl p-10 text-center">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-primary text-white shadow-glow">
          <Icon className="h-6 w-6" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {description ?? "This section is coming soon. Business logic remains intact — the UI is being built."}
        </p>
      </div>
    </div>
  );
}
