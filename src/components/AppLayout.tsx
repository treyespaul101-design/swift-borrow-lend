import { Link, Outlet, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  Landmark, Users, LogOut, Menu, X, LayoutDashboard, UserPlus2, Heart,
  Wallet, HandCoins, Receipt, BellRing, AlertTriangle, BarChart3,
  Settings, FileSpreadsheet, History, Search, Bell, ChevronDown,
  PanelLeftClose, PanelLeftOpen, Sun, Moon, Laptop, User as UserIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { useCurrentUser, useSignOut } from "@/lib/use-auth";
import { useTheme, type ThemeMode } from "@/lib/theme";
import { listMembers } from "@/lib/members.functions";
import { listOutsiders } from "@/lib/outsiders.functions";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuSub,
  DropdownMenuSubTrigger, DropdownMenuSubContent, DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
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
  const { mode, setMode } = useTheme();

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
  const isMember = user?.kind === "member";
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
    if (isBorrowerRoute && !(isMember && user?.memberCode)) navigate({ to: "/auth", replace: true });
  }, [isLoading, user, isMember, isAdmin, pathname, isAuthRoute, isAdminRoute, isBorrowerRoute, isSetPinRoute, navigate]);

  if (isLoading) {
    return <div className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground">Loading…</div>;
  }
  if (isAuthRoute || isSetPinRoute) {
    return <div className="min-h-screen bg-background text-foreground"><Outlet /></div>;
  }
  if (!user) return null;

  if (isMember) {
    return (
      <div className="min-h-screen text-foreground">
        <header className="sticky top-0 z-40 border-b border-border bg-background/70 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
            <Link to="/borrower" className="flex items-center gap-2.5">
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-primary text-white shadow-glow">
                <Landmark className="h-4 w-4" />
              </div>
              <div className="flex flex-col leading-tight">
                <span className="text-sm font-bold tracking-tight">Sinking Fund</span>
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Lend &amp; Borrow Hub</span>
              </div>
            </Link>
            <div className="flex items-center gap-3">
              <ThemeMenu mode={mode} setMode={setMode} />
              <span className="hidden text-xs text-muted-foreground sm:inline">Member · {user.memberCode}</span>
              <button onClick={signOut} className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-white/5 hover:text-foreground">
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
        { to: "/lender/contributions", label: "Contributions", icon: Wallet },
        { to: "/lender/loans", label: "Member Loans", icon: HandCoins },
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
        { to: "/lender/settings", label: "Settings", icon: Settings },
        { to: "/lender/backup", label: "Backup (Excel)", icon: FileSpreadsheet },
        { to: "/lender/activity", label: "Activity Logs", icon: History },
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
    pageTitle === "Dashboard" ? "Overview of the Sinking Fund" : `${pageTitle} management`;

  const sidebarWidth = collapsed ? "w-20" : "w-64";
  const contentPad = collapsed ? "lg:pl-20" : "lg:pl-64";

  return (
    <div className="min-h-screen text-foreground">
      {open && <div onClick={() => setOpen(false)} className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden" />}

      <aside className={cn(
        "fixed inset-y-0 left-0 z-40 border-r border-border bg-card/80 backdrop-blur-2xl transition-all duration-300 lg:translate-x-0",
        sidebarWidth,
        open ? "translate-x-0" : "-translate-x-full",
      )}>
        <div className="flex h-full flex-col">
          <div className={cn("flex h-16 items-center border-b border-border", collapsed ? "justify-center px-2" : "gap-2.5 px-5")}>
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-primary text-white shadow-glow">
              <Landmark className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="flex flex-col leading-tight">
                <span className="text-base font-bold tracking-tight">Sinking Fund</span>
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Lend &amp; Borrow Hub</span>
              </div>
            )}
          </div>

          <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
            {groups.map((g, gi) => (
              <div key={gi}>
                {g.label && !collapsed && (
                  <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{g.label}</p>
                )}
                {g.label && collapsed && <div className="mx-3 mb-2 h-px bg-border" />}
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
                          collapsed ? "justify-center p-2.5" : "gap-3 px-3 py-2.5",
                          active
                            ? "bg-gradient-primary text-white shadow-glow"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground",
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {!collapsed && <span className="truncate">{n.label}</span>}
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
                collapsed ? "justify-center p-2" : "gap-3 p-2.5",
              )}
              title={collapsed ? "Sign out" : undefined}
            >
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-primary text-sm font-bold text-white">
                {(user.username?.[0] ?? "A").toUpperCase()}
              </div>
              {!collapsed && (
                <>
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="truncate text-sm font-semibold">{user.username ?? "Admin"}</div>
                    <div className="truncate text-[11px] text-muted-foreground">Administrator</div>
                  </div>
                  <LogOut className="h-4 w-4 text-muted-foreground" />
                </>
              )}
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
            <ThemeMenu mode={mode} setMode={setMode} />
            <AdminMenu username={user.username ?? "Admin"} onSignOut={signOut} setMode={setMode} mode={mode} />
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 sm:py-8 lg:px-8"><Outlet /></main>

        <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} Sinking Fund Tracker. All rights reserved.
        </footer>
      </div>

      <Toaster position="top-right" richColors />
    </div>
  );
}

/* -------------------- Sub-components -------------------- */

function ThemeMenu({ mode, setMode }: { mode: ThemeMode; setMode: (m: ThemeMode) => void }) {
  const Icon = mode === "light" ? Sun : mode === "dark" ? Moon : Laptop;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="hidden rounded-xl border border-border bg-muted/40 p-2.5 text-muted-foreground hover:text-foreground sm:inline-flex"
          aria-label="Theme"
        >
          <Icon className="h-4 w-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Theme</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={mode} onValueChange={(v) => setMode(v as ThemeMode)}>
          <DropdownMenuRadioItem value="light"><Sun className="mr-2 h-4 w-4" /> Light</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark"><Moon className="mr-2 h-4 w-4" /> Dark</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system"><Laptop className="mr-2 h-4 w-4" /> System</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NotificationsBell() {
  // Uses recent activity — light client-side derivation from members/outsiders.
  const membersFn = useServerFn(listMembers);
  const outsidersFn = useServerFn(listOutsiders);
  const { data: members = [] } = useQuery<any[]>({ queryKey: ["members"], queryFn: () => membersFn() as any });
  const { data: outsiders = [] } = useQuery<any[]>({ queryKey: ["outsiders"], queryFn: () => outsidersFn() as any });

  const items = useMemo(() => {
    const list: { icon: any; label: string; hint: string; to?: string }[] = [];
    outsiders.slice(0, 3).forEach((o: any) =>
      list.push({ icon: UserPlus2, label: `Outsider: ${o.name}`, hint: "Recent borrower activity", to: `/lender/outsiders/${o.id}` }),
    );
    members.slice(0, 3).forEach((m: any) =>
      list.push({ icon: Users, label: `Member: ${m.name}`, hint: "Check reminders and loans", to: `/lender/members/${m.id}` }),
    );
    return list.slice(0, 6);
  }, [members, outsiders]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="relative hidden rounded-xl border border-border bg-muted/40 p-2.5 text-muted-foreground hover:text-foreground sm:inline-flex"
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
        <DropdownMenuLabel>Recent activity</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {items.length === 0 && (
          <div className="px-3 py-6 text-center text-xs text-muted-foreground">No notifications</div>
        )}
        {items.map((it, i) => (
          <DropdownMenuItem key={i} asChild>
            <Link to={it.to ?? "/lender"} className="flex items-start gap-2">
              <it.icon className="mt-0.5 h-4 w-4 text-primary" />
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

function AdminMenu({
  username, onSignOut, mode, setMode,
}: { username: string; onSignOut: () => void; mode: ThemeMode; setMode: (m: ThemeMode) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="hidden items-center gap-2 rounded-xl border border-border bg-muted/40 py-1.5 pl-1.5 pr-3 text-foreground hover:bg-muted sm:flex">
          <div className="grid h-7 w-7 place-items-center rounded-full bg-gradient-primary text-xs font-bold text-white">
            {(username[0] ?? "A").toUpperCase()}
          </div>
          <span className="text-sm font-medium">{username}</span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Signed in as {username}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link to="/lender/settings"><UserIcon className="mr-2 h-4 w-4" /> Profile</Link></DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            {mode === "light" ? <Sun className="mr-2 h-4 w-4" /> : mode === "dark" ? <Moon className="mr-2 h-4 w-4" /> : <Laptop className="mr-2 h-4 w-4" />}
            Theme
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuRadioGroup value={mode} onValueChange={(v) => setMode(v as ThemeMode)}>
              <DropdownMenuRadioItem value="light"><Sun className="mr-2 h-4 w-4" /> Light</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark"><Moon className="mr-2 h-4 w-4" /> Dark</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="system"><Laptop className="mr-2 h-4 w-4" /> System</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuItem asChild><Link to="/lender/reminders"><Bell className="mr-2 h-4 w-4" /> Notifications</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><Link to="/lender/settings"><Settings className="mr-2 h-4 w-4" /> Settings</Link></DropdownMenuItem>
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
