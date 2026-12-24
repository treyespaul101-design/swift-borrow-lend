import { useSession, setResponseHeader } from "@tanstack/react-start/server";

export type SessionData = {
  kind?: "admin" | "member" | "outsider";
  id?: string;
  version?: string;
  expiresAt?: number;
};

export async function getSession() {
  const password = process.env["SESSION_SECRET"];
  if (!password || password.length < 32) throw new Error("Sign-in is unavailable: session secret is not configured.");
  setResponseHeader("Cache-Control", "no-store");
  return useSession<SessionData>({
    password,
    name: "sf_verified_session_v2",
    sessionHeader: false,
    maxAge: 60 * 60 * 8,
    cookie: { httpOnly: true, sameSite: "none", secure: true, partitioned: true, path: "/" },
  });
}
