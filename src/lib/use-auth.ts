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

  return null;
}

export function setMemberAccess(member: { memberId: string; memberCode: string }) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem("userRole", "member");
  window.localStorage.setItem("memberId", member.memberId);
  window.localStorage.setItem("memberCode", member.memberCode);
  window.localStorage.removeItem("adminLoggedIn");
  emitAuthChanged();
}

export function setAdminAccess() {
  if (typeof window === "undefined") return;
  window.localStorage.setItem("userRole", "admin");
  window.localStorage.setItem("adminLoggedIn", "true");
  window.localStorage.removeItem("memberId");
  window.localStorage.removeItem("memberCode");
  emitAuthChanged();
}

export function clearAccess() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem("userRole");
  window.localStorage.removeItem("adminLoggedIn");
  window.localStorage.removeItem("memberId");
  window.localStorage.removeItem("memberCode");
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
