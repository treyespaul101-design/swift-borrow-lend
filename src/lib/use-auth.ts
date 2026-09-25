import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import type { CurrentUser } from "@/lib/auth.functions";

const AUTH_EVENT = "simple-auth-changed";

function emitAuthChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AUTH_EVENT));
  }
}

export function readStoredAuth(): CurrentUser {
  if (typeof window === "undefined") return null;

  const role = window.localStorage.getItem("userRole");

  if (role === "admin" && window.localStorage.getItem("adminLoggedIn") === "true") {
    return { kind: "admin", username: "admin" };
  }

  if (role === "member") {
    const memberId = window.localStorage.getItem("memberId");
    const memberCode = window.localStorage.getItem("memberCode");

    if (memberId && memberCode) {
      return { kind: "member", memberId, memberCode };
    }
  }

  if (role === "outsider") {
    const outsiderId = window.localStorage.getItem("outsiderId");
    const outsiderCode = window.localStorage.getItem("outsiderCode");
    if (outsiderId && outsiderCode) return { kind: "outsider", outsiderId, outsiderCode };
  }

  return null;
}

const ALL_KEYS = ["userRole", "adminLoggedIn", "memberId", "memberCode", "outsiderId", "outsiderCode"];
function wipe() {
  for (const k of ALL_KEYS) window.localStorage.removeItem(k);
}

export function setMemberAccess(member: { memberId: string; memberCode: string }) {
  if (typeof window === "undefined") return;
  wipe();
  window.localStorage.setItem("userRole", "member");
  window.localStorage.setItem("memberId", member.memberId);
  window.localStorage.setItem("memberCode", member.memberCode);
  emitAuthChanged();
}

export function setOutsiderAccess(o: { outsiderId: string; outsiderCode: string }) {
  if (typeof window === "undefined") return;
  wipe();
  window.localStorage.setItem("userRole", "outsider");
  window.localStorage.setItem("outsiderId", o.outsiderId);
  window.localStorage.setItem("outsiderCode", o.outsiderCode);
  emitAuthChanged();
}

export function setAdminAccess() {
  if (typeof window === "undefined") return;
  wipe();
  window.localStorage.setItem("userRole", "admin");
  window.localStorage.setItem("adminLoggedIn", "true");
  emitAuthChanged();
}

export function clearAccess() {
  if (typeof window === "undefined") return;
  wipe();
  emitAuthChanged();
}

export function useCurrentUser() {
  const [user, setUser] = useState<CurrentUser>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const sync = () => {
      setUser(readStoredAuth());
      setIsLoading(false);
    };

    sync();
    window.addEventListener("storage", sync);
    window.addEventListener(AUTH_EVENT, sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(AUTH_EVENT, sync);
    };
  }, []);

  return { data: user, isLoading };
}

export function useSignOut() {
  const navigate = useNavigate();

  return () => {
    clearAccess();
    navigate({ to: "/auth", replace: true });
  };
}
