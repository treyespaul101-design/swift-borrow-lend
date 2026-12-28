import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { peso } from "@/lib/format";

type Point = { month: string; released: number; repaid: number; collected: number; interest: number };

/** Monthly totals from the real records, oldest first. */
export function monthlyTrends(b: any): Point[] {
  const map = new Map<string, Point>();
  const add = (date: string, key: Exclude<keyof Point, "month">, value: unknown) => {
    const month = String(date).slice(0, 7);
    const p = map.get(month) ?? { month, released: 0, repaid: 0, collected: 0, interest: 0 };
    p[key] += Number(value || 0);
    map.set(month, p);
  };
  for (const c of b?.contributions ?? []) add(c.date, "collected", c.amount);
  for (const l of [...(b?.loans ?? []), ...(b?.outsiderLoans ?? [])]) add(l.loan_date, "released", l.principal);
  for (const p of [...(b?.payments ?? []), ...(b?.outsiderPayments ?? [])]) {
    add(p.date, "repaid", p.principal_paid);
    add(p.date, "interest", p.interest_paid);
  }
  return [...map.values()].sort((a, z) => a.month.localeCompare(z.month)).slice(-12);
}

function Card({ label, value, gradient, data, k, line }: { label: string; value: number; gradient: string; data?: Point[]; k?: keyof Point; line: string }) {
  return (
    <div className="overflow-hidden rounded-2xl text-white shadow-card" style={{ background: gradient }}>
      <div className="p-4 pb-1">
        <p className="text-2xl font-bold tabular-nums">{peso(value)}</p>
        <p className="text-sm">{label}</p>
        <p className="text-xs text-white/80">{line}</p>
      </div>
      <div className="h-14">
        {data && k && (
          <ResponsiveContainer>
            <AreaChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
              <Area type="monotone" dataKey={k} stroke="#fff" strokeWidth={3} fill="#fff" fillOpacity={0.18} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

export function KpiCards(props: { bundle: any; collected: number; available: number; outstanding: number; interest: number }) {
  const data = monthlyTrends(props.bundle);
  return (
    <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
      <Card label="Total fund collected" line="Line: contributions per month" value={props.collected} data={data} k="collected" gradient="linear-gradient(135deg,#6D28D9,#4F46E5)" />
      <Card label="Available balance" line="Cash on hand, not lent out" value={props.available} gradient="linear-gradient(135deg,#0E7490,#1D4ED8)" />
      <Card label="Outstanding loans (all unpaid principal)" line="Line: new loans released per month" value={props.outstanding} data={data} k="released" gradient="linear-gradient(135deg,#BE123C,#C2410C)" />
      <Card label="Interest collected" line="Line: interest per month" value={props.interest} data={data} k="interest" gradient="linear-gradient(135deg,#7E22CE,#4338CA)" />
    </div>
  );
}

export function TrendsChart({ bundle }: { bundle: any }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
      <h2 className="text-base font-bold">Loans released and repaid</h2>
      <div className="mt-3 h-64">
        <ResponsiveContainer>
          <BarChart data={monthlyTrends(bundle)}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis dataKey="month" fontSize={11} stroke="var(--muted-foreground)" tickLine={false} />
            <YAxis width={48} fontSize={11} stroke="var(--muted-foreground)" tickLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}K`} />
            <Tooltip formatter={(v: number) => peso(v)} contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} />
            <Legend />
            <Bar dataKey="released" name="Released" fill="#A78BFA" radius={[6, 6, 0, 0]} />
            <Bar dataKey="repaid" name="Principal repaid" fill="#22D3EE" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

const TILE = {
  violet: "linear-gradient(135deg,#6D28D9,#4F46E5)",
  blue: "linear-gradient(135deg,#0E7490,#1D4ED8)",
  red: "linear-gradient(135deg,#BE123C,#C2410C)",
  purple: "linear-gradient(135deg,#7E22CE,#4338CA)",
};

/** Colored figure card in the same style as the admin dashboard. */
export function Tile({ label, value, color, note }: { label: string; value: string; color: keyof typeof TILE; note?: string }) {
  return (
    <div className="kpi-tile rounded-2xl p-4 text-white shadow-card" style={{ background: TILE[color] }}>
      <p className="text-2xl font-bold tabular-nums">{value}</p>
      <p className="text-sm">{label}</p>
      {note && <p className="text-xs text-white/80">{note}</p>}
    </div>
  );
}
