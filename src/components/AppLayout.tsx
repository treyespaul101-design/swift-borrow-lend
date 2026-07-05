import { Link, Outlet, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  Landmark, Users, LogOut, Menu, X, LayoutDashboard, UserPlus2, Heart,
  Wallet, HandCoins, Receipt, BellRing, AlertTriangle, BarChart3,
  Settings, FileSpreadsheet, History, Search, Bell, ChevronDown,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { useCurrentUser, useSignOut } from "@/lib/use-auth";

type NavItem = { to: string; label: string; icon: any; disabled?: boolean };

export function AppLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data: user, isLoading } = useCurrentUser();
  const signOut = useSignOut();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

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
        <header className="sticky top-0 z-40 border-b border-white/10 bg-background/70 backdrop-blur-xl">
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
        { to: "/lender/members", label: "Contributions", icon: Wallet },
        { to: "/lender/members", label: "Member Loans", icon: HandCoins },
        { to: "/lender/outsiders", label: "Outsider Borrowers", icon: UserPlus2 },
        { to: "/lender/personal", label: "Personal Loans", icon: Heart },
      ],
    },
    {
      label: "Reports",
      items: [
        { to: "/lender", label: "Payments", icon: Receipt },
        { to: "/lender", label: "Interest Reminders", icon: BellRing },
        { to: "/lender", label: "Overdue Loans", icon: AlertTriangle },
        { to: "/lender", label: "Reports & Analytics", icon: BarChart3 },
      ],
    },
    {
      label: "System",
      items: [
        { to: "/lender", label: "Settings", icon: Settings },
        { to: "/lender", label: "Backup (Excel)", icon: FileSpreadsheet },
        { to: "/lender", label: "Activity Logs", icon: History },
      ],
    },
  ];

  const activeTop = (() => {
    if (pathname.startsWith("/lender/members")) return "Members";
    if (pathname.startsWith("/lender/outsiders")) return "Outsider Borrowers";
    if (pathname.startsWith("/lender/personal")) return "Personal Loans";
    return "Dashboard";
  })();

  const pageTitle =
    activeTop === "Dashboard" ? "Dashboard" :
    activeTop === "Members" ? "Members" :
    activeTop === "Outsider Borrowers" ? "Outsider Borrowers" :
    activeTop === "Personal Loans" ? "Personal Loans" : "Dashboard";

  const pageSubtitle =
    activeTop === "Dashboard" ? "Overview of the Sinking Fund" :
    `${activeTop} management`;

  return (
    <div className="min-h-screen text-foreground">
      {/* Mobile overlay */}
      {open && <div onClick={() => setOpen(false)} className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden" />}

      <aside className={cn(
        "fixed inset-y-0 left-0 z-40 w-64 border-r border-white/10 bg-[oklch(0.13_0.04_275)/0.85] backdrop-blur-2xl transition-transform lg:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full",
      )}>
        <div className="flex h-full flex-col">
          <div className="flex h-16 items-center gap-2.5 border-b border-white/10 px-5">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-primary text-white shadow-glow">
              <Landmark className="h-5 w-5" />
            </div>
            <div className="flex flex-col leading-tight">
              <span className="text-base font-bold tracking-tight">Sinking Fund</span>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Lend &amp; Borrow Hub</span>
            </div>
          </div>

          <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
            {groups.map((g, gi) => (
              <div key={gi}>
                {g.label && <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{g.label}</p>}
                <div className="space-y-1">
                  {g.items.map((n, i) => {
                    const active = n.label === activeTop;
                    const Icon = n.icon;
                    return (
                      <Link
                        key={`${gi}-${i}`}
                        to={n.to}
                        onClick={() => setOpen(false)}
                        className={cn(
                          "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                          active
                            ? "bg-gradient-primary text-white shadow-glow"
                            : "text-muted-foreground hover:bg-white/5 hover:text-foreground",
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{n.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="border-t border-white/10 p-3">
            <button
              onClick={signOut}
              className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-2.5 text-left transition-colors hover:bg-white/10"
            >
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-primary text-sm font-bold text-white">
                {(user.username?.[0] ?? "A").toUpperCase()}
              </div>
              <div className="min-w-0 flex-1 leading-tight">
                <div className="truncate text-sm font-semibold">{user.username ?? "Admin"}</div>
                <div className="truncate text-[11px] text-muted-foreground">Administrator</div>
              </div>
              <LogOut className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-white/10 bg-background/60 backdrop-blur-xl">
          <div className="flex h-20 items-center gap-4 px-4 sm:px-6 lg:px-8">
            <button
              onClick={() => setOpen((v) => !v)}
              className="rounded-lg border border-white/10 bg-white/5 p-2 text-muted-foreground hover:text-foreground lg:hidden"
              aria-label="Toggle menu"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-xl font-bold tracking-tight sm:text-2xl">{pageTitle}</h1>
              <p className="truncate text-xs text-muted-foreground sm:text-sm">{pageSubtitle}</p>
            </div>

            <div className="hidden max-w-md flex-1 md:block">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  placeholder="Search anything…"
                  className="h-10 w-full rounded-xl border border-white/10 bg-white/5 pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground focus:border-primary/50"
                />
              </div>
            </div>

            <button className="relative hidden rounded-xl border border-white/10 bg-white/5 p-2.5 text-muted-foreground hover:text-foreground sm:inline-flex">
              <Bell className="h-4 w-4" />
              <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">3</span>
            </button>

            <div className="hidden items-center gap-2 rounded-xl border border-white/10 bg-white/5 py-1.5 pl-1.5 pr-3 sm:flex">
              <div className="grid h-7 w-7 place-items-center rounded-full bg-gradient-primary text-xs font-bold text-white">
                {(user.username?.[0] ?? "A").toUpperCase()}
              </div>
              <span className="text-sm font-medium">{user.username ?? "Admin"}</span>
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 sm:py-8 lg:px-8"><Outlet /></main>

        <footer className="border-t border-white/10 py-6 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} Sinking Fund Tracker. All rights reserved.
        </footer>
      </div>

      <Toaster position="top-right" richColors />
    </div>
  );
}
