import { Link, Outlet, useRouterState, useNavigate } from "@tanstack/react-router";
import { Landmark, LayoutDashboard, Users, Menu, X, LogOut } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";

const PUBLIC_ROUTES = ["/auth"];

export function AppLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { user, isAdmin, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const isPublic = PUBLIC_ROUTES.includes(pathname);
  const isAuthed = !!user || isAdmin;

  // Build nav based on role
  const nav = isAdmin
    ? [
        { to: "/", label: "Overview", icon: LayoutDashboard },
        { to: "/lender", label: "Lender", icon: Landmark },
        { to: "/borrower", label: "Borrower", icon: Users },
      ]
    : [{ to: "/borrower", label: "My Dashboard", icon: Users }];

  useEffect(() => {
    if (loading) return;
    if (!isAuthed && !isPublic) {
      navigate({ to: "/auth", replace: true });
      return;
    }
    // Non-admin Google users cannot access lender or overview
    if (isAuthed && !isAdmin && (pathname === "/lender" || pathname === "/")) {
      navigate({ to: "/borrower", replace: true });
    }
  }, [loading, isAuthed, isAdmin, isPublic, pathname, navigate]);

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/auth", replace: true });
  };

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  // Public route: render without app chrome
  if (isPublic) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <Outlet />
      </div>
    );
  }

  if (!isAuthed) return null; // redirecting

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to={isAdmin ? "/" : "/borrower"} className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center rounded-md bg-primary text-primary-foreground">
              <Landmark className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold tracking-tight">Sinking Fund</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {nav.map((n) => {
              const active = pathname === n.to;
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                  )}
                >
                  {n.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {isAdmin ? "Admin" : user?.email}
            </span>
            <button
              onClick={handleSignOut}
              className="hidden items-center gap-1 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground md:inline-flex"
              aria-label="Sign out"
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
                const active = pathname === n.to;
                const Icon = n.icon;
                return (
                  <Link
                    key={n.to}
                    to={n.to}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium",
                      active
                        ? "bg-primary text-primary-foreground"
                        : "text-foreground hover:bg-secondary",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {n.label}
                  </Link>
                );
              })}
              <button
                onClick={handleSignOut}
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
    </div>
  );
}
