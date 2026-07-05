import { Link, Outlet, useRouterState, useNavigate } from "@tanstack/react-router";
import { Landmark, Users, LogOut, Menu, X, LayoutDashboard, UserPlus2, Heart } from "lucide-react";
import { useEffect, useState } from "react";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { useCurrentUser, useSignOut } from "@/lib/use-auth";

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

    if (isSetPinRoute) {
      navigate({ to: "/auth", replace: true });
      return;
    }

    if (pathname === "/") {
      navigate({ to: isAdmin ? "/lender" : isMember ? "/borrower" : "/auth", replace: true });
      return;
    }

    if (isAuthRoute) {
      if (isAdmin) navigate({ to: "/lender", replace: true });
      if (isMember) navigate({ to: "/borrower", replace: true });
      return;
    }

    if (isAdminRoute && !isAdmin) {
      navigate({ to: "/auth", replace: true });
      return;
    }

    if (isBorrowerRoute && !(isMember && user?.memberCode)) {
      navigate({ to: "/auth", replace: true });
    }
  }, [isLoading, user, isMember, isAdmin, pathname, isAuthRoute, isAdminRoute, isBorrowerRoute, isSetPinRoute, navigate]);

  if (isLoading) {
    return (
      <div className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  if (isAuthRoute || isSetPinRoute) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <Outlet />
      </div>
    );
  }

  if (!user) return null;

  const nav = isAdmin
    ? [
        { to: "/lender", label: "Overview", icon: LayoutDashboard },
        { to: "/lender/members", label: "Members", icon: Users },
        { to: "/lender/outsiders", label: "Outsider Borrowers", icon: UserPlus2 },
        { to: "/lender/personal", label: "Personal Loans", icon: Heart },
      ]
    : [{ to: "/borrower", label: "My Account", icon: Users }];

  return (
    <div className="min-h-screen text-foreground">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to={isAdmin ? "/lender" : "/borrower"} className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-primary text-white shadow-glow">
              <Landmark className="h-4 w-4" />
            </div>
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-bold tracking-tight">Sinking Fund</span>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Lend &amp; Borrow Hub</span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {nav.map((n) => {
              const active = pathname === n.to || (n.to !== "/lender" && pathname.startsWith(n.to));
              const Icon = n.icon;
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  className={cn(
                    "flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition-all",
                    active
                      ? "bg-gradient-primary text-white shadow-glow"
                      : "text-muted-foreground hover:bg-white/5 hover:text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {n.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {isAdmin ? `Admin · ${user.username}` : `Member · ${user.memberCode}`}
            </span>
            <button
              onClick={signOut}
              className="hidden items-center gap-1 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground md:inline-flex"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
            <button
              onClick={() => setOpen((v) => !v)}
              className="rounded-md p-2 text-muted-foreground hover:bg-secondary md:hidden"
              aria-label="Toggle menu"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {open && (
          <div className="border-t border-border bg-card md:hidden">
            <nav className="mx-auto flex max-w-7xl flex-col px-4 py-2">
              {nav.map((n) => {
                const Icon = n.icon;
                const active = pathname === n.to;
                return (
                  <Link
                    key={n.to}
                    to={n.to}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium",
                      active ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-secondary",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {n.label}
                  </Link>
                );
              })}
              <button
                onClick={() => { setOpen(false); signOut(); }}
                className="mt-1 flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-secondary"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <Outlet />
      </main>

      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} Sinking Fund Tracker
      </footer>
      <Toaster position="top-right" richColors />
    </div>
  );
}
