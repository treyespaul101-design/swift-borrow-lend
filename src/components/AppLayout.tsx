import { Link, Outlet, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  Users, LogOut, Menu, X, LayoutDashboard, UserPlus2, Heart,
  Receipt, BellRing, AlertTriangle, BarChart3,
  FileSpreadsheet, History, Search, Bell,
  PanelLeftClose, PanelLeftOpen, Sun, Moon, MoreVertical, Sparkles,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { useCurrentUser, useSignOut } from "@/lib/use-auth";
import { useTheme } from "@/lib/theme";
import { getAdminOverview, listMembers } from "@/lib/members.functions";
import { listOutsiders } from "@/lib/outsiders.functions";
import { formatDate, peso, todayPH } from "@/lib/format";
import brandLogo from "@/assets/best-duo-sinking-fund-logo.svg";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

type NavItem = { to: string; label: string; icon: any };
const COLLAPSE_KEY = "sidebar-collapsed";

export function AppLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data: user, isLoading } = useCurrentUser();
  const signOut = useSignOut();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const { mode, toggle } = useTheme();

  useEffect(() => {
    if (typeof window === "undefined") return;
    setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === "1");
  }, []);
  const toggleCollapsed = () => {
    setCollapsed((v) => {
      const next = !v;
      window.localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      return next;
    });
  };

  const isAdmin = user?.kind === "admin";
  const isMember = user?.kind === "member" || user?.kind === "outsider";
  const isAuthRoute = pathname === "/auth";
  const isAdminRoute = pathname === "/lender" || pathname.startsWith("/lender/");
  const isBorrowerRoute = pathname === "/borrower" || pathname.startsWith("/borrower/");
  const isSetPinRoute = pathname === "/set-pin";

  useEffect(() => {
    if (isLoading) return;
    if (isSetPinRoute) { navigate({ to: "/auth", replace: true }); return; }
    if (pathname === "/") {
      navigate({ to: isAdmin ? "/lender" : isMember ? "/borrower" : "/auth", replace: true });
      return;
    }
    if (isAuthRoute) {
      if (isAdmin) navigate({ to: "/lender", replace: true });
      if (isMember) navigate({ to: "/borrower", replace: true });
      return;
    }
    if (isAdminRoute && !isAdmin) { navigate({ to: "/auth", replace: true }); return; }
    if (isBorrowerRoute && !isMember) navigate({ to: "/auth", replace: true });
  }, [isLoading, user, isMember, isAdmin, pathname, isAuthRoute, isAdminRoute, isBorrowerRoute, isSetPinRoute, navigate]);

  if (isLoading) {
    return <div className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground">Loading…</div>;
  }
  if (isAuthRoute || isSetPinRoute) {
    return <div className="min-h-screen bg-background text-foreground"><Outlet /></div>;
  }
  if (!user) return null;

  if (user.kind === "member" || user.kind === "outsider") {
    const who = user.kind === "member" ? `Member · ${user.memberCode}` : `Borrower · ${user.outsiderCode}`;
    return (
      <div className="min-h-screen text-foreground">
        <header className="sticky top-0 z-40 border-b border-border bg-background/70 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
            <Link to="/borrower" className="flex items-center gap-2.5">
              <img src={brandLogo} alt="Best Duo Sinking Fund" className="h-10 w-10 rounded-full shadow-glow" />
              <div className="flex flex-col leading-tight">
                <span className="text-sm font-bold tracking-tight">Best Duo</span>
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Sinking Fund</span>
              </div>
            </Link>
            <div className="flex items-center gap-3">
              <ThemeToggle mode={mode} toggle={toggle} />
              <span className="hidden text-xs text-muted-foreground sm:inline">{who}</span>
              <button onClick={signOut} className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-foreground/5 hover:text-foreground">
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8"><Outlet /></main>
        <Toaster position="top-right" richColors />
      </div>
    );
  }

  // Admin sidebar layout
  const groups: { label?: string; items: NavItem[] }[] = [
    { items: [{ to: "/lender", label: "Dashboard", icon: LayoutDashboard }] },
    {
      label: "Management",
      items: [
        { to: "/lender/members", label: "Members", icon: Users },
        { to: "/lender/outsiders", label: "Outsider Borrowers", icon: UserPlus2 },
        { to: "/lender/personal", label: "Personal Loans", icon: Heart },
      ],
    },
    {
      label: "Reports",
      items: [
        { to: "/lender/payments", label: "Payments", icon: Receipt },
        { to: "/lender/reminders", label: "Interest Reminders", icon: BellRing },
        { to: "/lender/overdue", label: "Overdue Loans", icon: AlertTriangle },
        { to: "/lender/reports", label: "Reports & Analytics", icon: BarChart3 },
      ],
    },
    {
      label: "System",
      items: [
        { to: "/lender/backup", label: "Backup (Excel)", icon: FileSpreadsheet },
        { to: "/lender/activity", label: "Activity Logs", icon: History },
        { to: "/lender/corrections", label: "Safe Corrections", icon: History },
      ],
    },
  ];

  const isRouteActive = (to: string) => {
    if (to === "/lender") return pathname === "/lender";
    return pathname === to || pathname.startsWith(to + "/");
  };

  const activeItem = groups.flatMap((g) => g.items).find((i) => isRouteActive(i.to));
  const pageTitle = activeItem?.label ?? "Dashboard";
  const pageSubtitle =
    pageTitle === "Dashboard" ? "Best Duo Sinking Fund overview" : `${pageTitle} management`;

  const sidebarWidth = collapsed ? "w-72 max-w-[85vw] lg:w-20" : "w-72 max-w-[85vw] lg:w-64";
  const contentPad = collapsed ? "lg:pl-20" : "lg:pl-64";

  return (
    <div className="min-h-screen text-foreground">
      {open && <div onClick={() => setOpen(false)} className="fixed inset-0 z-30 bg-background/80 backdrop-blur-sm lg:hidden" />}

      <aside className={cn(
        "fixed inset-y-0 left-0 z-40 border-r border-border bg-card/95 backdrop-blur-2xl transition-all duration-300 lg:translate-x-0",
        sidebarWidth,
        open ? "translate-x-0" : "-translate-x-full",
      )}>
        <div className="flex h-full flex-col">
          <div className={cn("flex h-16 items-center gap-2.5 border-b border-border px-5", collapsed && "lg:justify-center lg:px-2")}>
            <img src={brandLogo} alt="Best Duo Sinking Fund" className="h-10 w-10 shrink-0 rounded-full shadow-glow" />
            <div className={cn("flex flex-col leading-tight", collapsed && "lg:hidden")}>
              <span className="text-base font-bold tracking-tight">Best Duo</span>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Sinking Fund</span>
            </div>
          </div>

          <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
            {groups.map((g, gi) => (
              <div key={gi}>
                {g.label && (!collapsed || open) && (
                  <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{g.label}</p>
                )}
                 {g.label && collapsed && !open && <div className="mx-3 mb-2 hidden h-px bg-border lg:block" />}
                <div className="space-y-1">
                  {g.items.map((n) => {
                    const active = isRouteActive(n.to);
                    const Icon = n.icon;
                    return (
                      <Link
                        key={n.to}
                        to={n.to}
                        onClick={() => setOpen(false)}
                        title={collapsed ? n.label : undefined}
                        className={cn(
                          "flex items-center rounded-xl text-sm font-medium transition-all",
                           collapsed ? "gap-3 px-3 py-2.5 lg:justify-center lg:p-2.5" : "gap-3 px-3 py-2.5",
                          active
                            ? "bg-gradient-primary text-primary-foreground shadow-glow"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground",
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                         <span className={cn("truncate", collapsed && "lg:hidden")}>{n.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="border-t border-border p-3">
            <button
              onClick={toggleCollapsed}
              className="mb-2 hidden w-full items-center justify-center gap-2 rounded-lg border border-border bg-muted/40 p-2 text-xs text-muted-foreground hover:text-foreground lg:flex"
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <><PanelLeftClose className="h-4 w-4" /> Collapse</>}
            </button>
            <button
              onClick={signOut}
              className={cn(
                "flex w-full items-center rounded-xl border border-border bg-muted/40 text-left transition-colors hover:bg-muted",
                 collapsed ? "gap-3 p-2.5 lg:justify-center lg:p-2" : "gap-3 p-2.5",
              )}
              title={collapsed ? "Sign out" : undefined}
            >
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-primary text-sm font-bold text-primary-foreground">
                {(user.username?.[0] ?? "A").toUpperCase()}
              </div>
               <div className={cn("contents", collapsed && "lg:hidden")}>
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="truncate text-sm font-semibold">{user.username ?? "Admin"}</div>
                    <div className="truncate text-[11px] text-muted-foreground">Administrator</div>
                  </div>
                  <LogOut className="h-4 w-4 text-muted-foreground" />
               </div>
            </button>
          </div>
        </div>
      </aside>

      <div className={cn("transition-all duration-300", contentPad)}>
        <header className="sticky top-0 z-20 border-b border-border bg-background/60 backdrop-blur-xl">
          <div className="flex h-20 items-center gap-4 px-4 sm:px-6 lg:px-8">
            <button
              onClick={() => setOpen((v) => !v)}
              className="rounded-lg border border-border bg-muted/40 p-2 text-muted-foreground hover:text-foreground lg:hidden"
              aria-label="Toggle menu"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-xl font-bold tracking-tight sm:text-2xl">{pageTitle}</h1>
              <p className="truncate text-xs text-muted-foreground sm:text-sm">{pageSubtitle}</p>
            </div>

            <div className="hidden max-w-md flex-1 md:block">
              <GlobalSearch />
            </div>

            <NotificationsBell />
            <ThemeToggle mode={mode} toggle={toggle} />
            <UtilityMenu onSignOut={signOut} />
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 sm:py-8 lg:px-8"><Outlet /></main>

        <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} Best Duo Sinking Fund. All rights reserved.
        </footer>
      </div>

      <Toaster position="top-right" richColors />
    </div>
  );
}

/* -------------------- Sub-components -------------------- */

function ThemeToggle({ mode, toggle }: { mode: "light" | "dark"; toggle: () => void }) {
  return (
    <button
      onClick={toggle}
      aria-label="Toggle theme"
      className="hidden rounded-xl border border-border bg-muted/40 p-2.5 text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
    >
      {mode === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

function NotificationsBell() {
  const membersFn = useServerFn(listMembers);
  const outsidersFn = useServerFn(listOutsiders);
  const overviewFn = useServerFn(getAdminOverview);
  const { data: members = [] } = useQuery<any[]>({ queryKey: ["members"], queryFn: () => membersFn() as any });
  const { data: outsiders = [] } = useQuery<any[]>({ queryKey: ["outsiders"], queryFn: () => outsidersFn() as any });
  const { data: overview } = useQuery<any>({ queryKey: ["adminOverview"], queryFn: () => overviewFn() as any });

  const items = useMemo(() => {
    const list: { icon: any; label: string; hint: string; to: string; alert?: boolean }[] = [];
    const today = new Date();
    const soon = new Date(today);
    soon.setDate(soon.getDate() + 7);
    const todayISO = todayPH();
    const soonISO = todayPH(Math.round((soon.getTime() - today.getTime()) / 86_400_000));
    const reminders = ((overview?.interestReminders ?? []) as any[])
      .filter((r) => Number(r.interestDue) > 0 && r.nextInterestDate <= soonISO)
      .slice(0, 4);
    reminders.forEach((r) => {
      const outsider = r.type === "Outsider Borrower";
      const overdue = r.nextInterestDate <= todayISO;
      list.push({
        icon: overdue ? AlertTriangle : BellRing,
        label: `${r.name} · ${peso(r.interestDue)}`,
        hint: `${outsider ? "Outsider" : "Member"} · ${overdue ? "Overdue" : "Due"} ${formatDate(r.nextInterestDate)}`,
        to: outsider ? `/lender/outsiders/${r.borrowerId}` : `/lender/members/${r.borrowerId}`,
        alert: overdue,
      });
    });
    outsiders.slice(0, 3).forEach((o: any) =>
      list.push({ icon: UserPlus2, label: `Outsider: ${o.name}`, hint: "Recent borrower activity", to: `/lender/outsiders/${o.id}` }),
    );
    members.slice(0, 3).forEach((m: any) =>
      list.push({ icon: Users, label: `Member: ${m.name}`, hint: "Check reminders and loans", to: `/lender/members/${m.id}` }),
    );
    return list.slice(0, 6);
  }, [members, outsiders, overview]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="relative inline-flex rounded-xl border border-border bg-muted/40 p-2.5 text-muted-foreground hover:text-foreground"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          {items.length > 0 && (
            <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
              {items.length}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel>Notifications</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {items.length === 0 && (
          <div className="px-3 py-6 text-center text-xs text-muted-foreground">No notifications</div>
        )}
        {items.map((it, i) => (
          <DropdownMenuItem key={i} asChild>
            <Link to={it.to} className="flex items-start gap-2">
              <it.icon className={cn("mt-0.5 h-4 w-4", it.alert ? "text-destructive" : "text-primary")} />
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{it.label}</div>
                <div className="truncate text-[11px] text-muted-foreground">{it.hint}</div>
              </div>
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function UtilityMenu({ onSignOut }: { onSignOut: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          aria-label="More"
          className="inline-flex rounded-xl border border-border bg-muted/40 p-2.5 text-muted-foreground hover:text-foreground"
        >
          <MoreVertical className="h-4 w-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem asChild>
          <Link to="/lender/reminders"><Bell className="mr-2 h-4 w-4" /> Notifications</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/lender/backup"><FileSpreadsheet className="mr-2 h-4 w-4" /> Backup</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onSignOut}><LogOut className="mr-2 h-4 w-4" /> Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function GlobalSearch() {
  const [q, setQ] = useState("");
  const [focused, setFocused] = useState(false);
  const membersFn = useServerFn(listMembers);
  const outsidersFn = useServerFn(listOutsiders);
  const { data: members = [] } = useQuery<any[]>({ queryKey: ["members"], queryFn: () => membersFn() as any });
  const { data: outsiders = [] } = useQuery<any[]>({ queryKey: ["outsiders"], queryFn: () => outsidersFn() as any });

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return [] as { type: string; label: string; hint?: string; to: string; icon: any }[];
    const out: { type: string; label: string; hint?: string; to: string; icon: any }[] = [];
    for (const m of members as any[]) {
      const hay = `${m.name ?? ""} ${m.member_code ?? m.memberCode ?? ""}`.toLowerCase();
      if (hay.includes(term)) {
        out.push({ type: "Member", label: m.name, hint: m.member_code ?? m.memberCode, to: `/lender/members/${m.id}`, icon: Users });
      }
    }
    for (const o of outsiders as any[]) {
      const hay = `${o.name ?? ""}`.toLowerCase();
      if (hay.includes(term)) {
        out.push({ type: "Outsider", label: o.name, to: `/lender/outsiders/${o.id}`, icon: UserPlus2 });
      }
    }
    return out.slice(0, 8);
  }, [q, members, outsiders]);

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setTimeout(() => setFocused(false), 150)}
        placeholder="Search members, borrowers, codes…"
        className="h-10 w-full rounded-xl border border-border bg-muted/40 pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground focus:border-primary/50"
      />
      {focused && q && (
        <div className="absolute left-0 right-0 top-12 z-30 max-h-96 overflow-y-auto rounded-xl border border-border bg-popover p-1 shadow-card">
          {results.length === 0 ? (
            <div className="px-3 py-4 text-center text-xs text-muted-foreground">No matches</div>
          ) : (
            results.map((r, i) => (
              <Link
                key={i}
                to={r.to}
                onClick={() => setQ("")}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-muted"
              >
                <r.icon className="h-4 w-4 text-primary" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{r.label}</div>
                  {r.hint && <div className="truncate text-[11px] text-muted-foreground">{r.hint}</div>}
                </div>
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{r.type}</span>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
}
