import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { LogOut, MoreVertical } from "lucide-react";

type Item = { to: any; label: string; icon: any };

/** Reports and System pages. Opens on mouse hover, click or tap. */
export function AdminMenu({ groups, onSignOut }: { groups: { label?: string; items: Item[] }[]; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const row = "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm hover:bg-muted";
  return (
    <div className="relative" onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)} onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <button type="button" aria-label="Admin menu" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="grid h-11 w-11 place-items-center rounded-full border border-border bg-muted/40">
        <MoreVertical className="h-5 w-5" />
      </button>
      {open && (
        <div className="menu-pop absolute right-0 top-full z-50 w-64 pt-2">
          <div className="max-h-[70vh] overflow-y-auto rounded-xl border border-border bg-popover p-2 shadow-card">
            {groups.map((g) => (
              <div key={g.label}>
                <p className="px-3 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{g.label}</p>
                {g.items.map((n) => (
                  <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className={row}><n.icon className="h-4 w-4" />{n.label}</Link>
                ))}
              </div>
            ))}
            <button type="button" onClick={onSignOut} className={`${row} mt-1 border-t border-border`}><LogOut className="h-4 w-4" />Sign out</button>
          </div>
        </div>
      )}
    </div>
  );
}
