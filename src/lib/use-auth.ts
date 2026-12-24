import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { getCurrentUser, logout } from "./auth.functions";
import type { CurrentUser } from "./auth.functions";

const AUTH_EVENT = "verified-auth-changed";
function changed() { window.dispatchEvent(new Event(AUTH_EVENT)); }
function wipeLegacy() {
  for (const key of ["userRole", "adminLoggedIn", "memberId", "memberCode", "outsiderId", "outsiderCode"]) window.localStorage.removeItem(key);
}
// These functions only refresh display state. The server owns identity and permissions.
export function setMemberAccess(_member: { memberId: string; memberCode: string }) { wipeLegacy(); changed(); }
export function setOutsiderAccess(_outsider: { outsiderId: string; outsiderCode: string }) { wipeLegacy(); changed(); }
export function setAdminAccess() { wipeLegacy(); changed(); }

export function useCurrentUser() {
  const getUser = useServerFn(getCurrentUser);
  const [user, setUser] = useState<CurrentUser>(null);
  const [isLoading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    wipeLegacy();
    const sync = async () => {
      try { const result = await getUser(); if (active) setUser(result); }
      catch { if (active) setUser(null); }
      finally { if (active) setLoading(false); }
    };
    void sync();
    window.addEventListener(AUTH_EVENT, sync);
    window.addEventListener("focus", sync);
    return () => { active = false; window.removeEventListener(AUTH_EVENT, sync); window.removeEventListener("focus", sync); };
  }, [getUser]);
  return { data: user, isLoading };
}

export function useSignOut() {
  const endSession = useServerFn(logout);
  const navigate = useNavigate();
  const qc = useQueryClient();
  return async () => {
    await endSession();
    qc.clear();
    wipeLegacy();
    changed();
    await navigate({ to: "/auth", replace: true });
  };
}
