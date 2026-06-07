import { useSession } from "@tanstack/react-start/server";

export type SessionData =
  | { kind: "member"; memberId: string }
  | { kind: "admin"; username: string }
  | Record<string, never>;

const sessionConfig = {
  password:
    process.env.SESSION_SECRET ||
    "sf-default-session-secret-please-rotate-32chars-xx",
  name: "sf_session",
  maxAge: 60 * 60 * 24 * 30,
  cookie: {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: true,
    path: "/",
  },
};

export async function getSession() {
  return useSession<SessionData>(sessionConfig);
}
