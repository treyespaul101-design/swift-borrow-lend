import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { activeRead } from "../lib/financial-reads";

describe("reading financial records", () => {
  it("returns every row beyond the 1,000-row page", async () => {
    const all = Array.from({ length: 2300 }, (_, i) => ({ id: i }));
    const client = createClient("https://example.test", "key", {
      global: {
        fetch: async (input) => {
          const p = new URL(String(input)).searchParams;
          const from = Number(p.get("offset") ?? 0);
          const rows = all.slice(from, from + Math.min(Number(p.get("limit") ?? 1000), 1000));
          return new Response(JSON.stringify(rows), { headers: { "content-type": "application/json" } });
        },
      },
    });
    const { data } = await activeRead(client, "contributions").select("id").order("date");
    expect(data).toHaveLength(2300);
    expect(new Set(data!.map((r: any) => r.id)).size).toBe(2300);
  });
});

it("hides records from a closed year without deleting them", async () => {
  const seen: string[] = [];
  const client = createClient("https://example.test", "key", {
    global: {
      fetch: async (input) => {
        const url = new URL(String(input));
        seen.push(decodeURIComponent(url.search));
        const body = url.pathname.endsWith("activity_log") ? [{ created_at: "2026-12-31T04:00:00Z" }] : [];
        return new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
      },
    },
  });
  await activeRead(client, "contributions").select("*");
  await activeRead(client, "members").select("*, loans(*, loan_payments(*))");
  expect(seen.join(" ")).toContain("created_at=gt.2026-12-31T04:00:00Z");
  expect(seen.join(" ")).toContain("loans.created_at=gt.2026-12-31T04:00:00Z");
});
