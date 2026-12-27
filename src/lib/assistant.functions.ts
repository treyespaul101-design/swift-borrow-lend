import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { activeRead } from "./financial-reads";
import { computeLoanState, isOverdue, nextInterestDate } from "./loan-math";

const input = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(4000) })).min(1).max(12),
});

const GUIDE = `You are the helper inside the Best Duo Sinking Fund app, talking with the fund owner.
Reply in the language of the owner's last message: English, Tagalog or Bisaya (Cebuano). Use simple words and keep it short.
Answer only from the guide and data below. If something is not there, say you do not know. Never guess a figure. Show the steps of any calculation.
You can only explain. You cannot add, change or delete records.

Rules the app uses:
- Interest is charged every monthly anniversary of the loan date, on the principal still unpaid. Short months use their last day.
- Interest paid early is kept as advance. Paying more principal than owed is kept as credit.
- Overdue: still owing, and interest due before today is unpaid or the loan cycle end date has passed.
- Outstanding loans is all unpaid principal. Overdue is only the late loans, including their unpaid interest.
- Cash on hand = contributions + interest collected - unpaid loan principal - unpaid personal loans - payouts at year close.
- Pending contributions: each active member's regular amount for every 15th and month end since the start date, less what they paid.

Pages: Dashboard (totals, pending contributions, Close Year at the bottom), Members, Outsider Borrowers, Personal Loans (open a person to add loans and payments), Payments, Interest Reminders, Overdue Loans, Reports, Backup (Excel), Activity Logs, Safe Corrections (fix a wrong entry).`;

/** Current figures. No access codes, passwords or contact details are included. */
async function snapshot() {
  const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
  const results = await Promise.all([
    activeRead(sb, "members").select("id,name,status,regular_amount"),
    activeRead(sb, "outsider_borrowers").select("id,name"),
    activeRead(sb, "contributions").select("member_id,amount,date"),
    activeRead(sb, "loans").select("*"),
    activeRead(sb, "loan_payments").select("loan_id,date,principal_paid,interest_paid"),
    activeRead(sb, "outsider_loans").select("*"),
    activeRead(sb, "outsider_loan_payments").select("outsider_loan_id,date,principal_paid,interest_paid"),
  ]);
  if (results.some((r) => r.error)) throw new Error("Unable to read the records.");
  const [members, outsiders, contributions, loans, pays, oloans, opays] = results.map((r) => (r.data ?? []) as any[]);

  const lines: string[] = [];
  const add = (list: any[], payments: any[], key: string, people: any[], ownerKey: string, type: string) => {
    for (const l of list) {
      const ps = payments.filter((p) => p[key] === l.id);
      const st = computeLoanState(l, ps);
      if (st.remaining <= 0 && st.interestDue <= 0) continue;
      const who = people.find((m) => m.id === l[ownerKey])?.name ?? "Unknown";
      lines.push(`${who}|${type}|${l.loan_date}|${l.principal}|${Number(l.monthly_interest_rate ?? 0.05) * 100}%|${st.remaining}|${st.interestDue}|${nextInterestDate(l.loan_date)}|${isOverdue(l, ps) ? "overdue" : "ok"}`);
    }
  };
  add(loans, pays, "loan_id", members, "member_id", "member");
  add(oloans, opays, "outsider_loan_id", outsiders, "outsider_id", "outsider");

  const paid = members.map((m) => `${m.name}|${m.status}|${m.regular_amount}|${contributions.filter((c) => c.member_id === m.id).reduce((s, c) => s + Number(c.amount), 0)}`);
  const sum = (rows: any[], k: string) => rows.reduce((s, x) => s + Number(x[k] || 0), 0);

  return `Today: ${new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date())}. Amounts are Philippine pesos.
All-time totals: contributions ${sum(contributions, "amount")}; interest collected ${sum(pays, "interest_paid") + sum(opays, "interest_paid")}.
Members (name|status|regular amount|total contributed):
${paid.join("\n")}
Unpaid loans (name|type|loan date|principal|monthly rate|balance|interest due|next interest date|state):
${lines.join("\n")}`;
}

export const askAssistant = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => input.parse(d))
  .handler(async ({ data }) => {
    await (await import("./authorization.server")).requireAdmin();
    const key = process.env.LOVABLE_API_KEY;
    if (!key) return { reply: "The AI helper is not switched on yet. Enable AI for this project in Lovable." };
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.AI_MODEL || "google/gemini-2.5-flash",
        messages: [{ role: "system", content: `${GUIDE}\n\n${await snapshot()}` }, ...data.messages],
      }),
    });
    if (res.status === 402) return { reply: "The AI helper has run out of Lovable AI credits." };
    if (res.status === 429) return { reply: "Too many questions at once. Please wait a moment." };
    if (!res.ok) {
      console.error("AI gateway", res.status, await res.text());
      return { reply: "The AI helper could not answer right now. Please try again later." };
    }
    const body: any = await res.json();
    return { reply: String(body.choices?.[0]?.message?.content || "I could not answer that.") };
  });
