import { ChevronRight } from "lucide-react";
import { useOpenCard } from "@/lib/use-open-card";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listOutsiders, addOutsider } from "@/lib/outsiders.functions";
import { listMembers } from "@/lib/members.functions";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { peso } from "@/lib/format";
import { Plus, UserPlus2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/lender/outsiders/")({
  head: () => pageMeta("Outsider Borrowers", "View and manage admin-only outsider borrower records."),
  component: OutsidersList,
});

function OutsidersList() {
  const openCard = useOpenCard();
  const fn = useServerFn(listOutsiders);
  const memFn = useServerFn(listMembers);
  const addFn = useServerFn(addOutsider);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["outsiders"], queryFn: () => fn() });
  const { data: members } = useQuery({ queryKey: ["membersBasic"], queryFn: () => memFn() });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "", contact: "", address: "", email: "",
    referred_by_name: "", referred_by_member_id: "", relationship: "", notes: "",
  });

  const add = useMutation({
    mutationFn: () =>
      addFn({
        data: {
          name: form.name,
          contact: form.contact || null,
          address: form.address || null,
          email: form.email || null,
          referred_by_name: form.referred_by_name || null,
          referred_by_member_id: form.referred_by_member_id || null,
          relationship: form.relationship || null,
          notes: form.notes || null,
          status: "active",
        },
      }),
    onSuccess: () => {
      setOpen(false);
      setForm({ name: "", contact: "", address: "", email: "", referred_by_name: "", referred_by_member_id: "", relationship: "", notes: "" });
      qc.invalidateQueries({ queryKey: ["outsiders"] });
      qc.invalidateQueries({ queryKey: ["adminOverview"] });
      toast.success("Outsider borrower added");
    },
    onError: (e: any) => toast.error(e?.message ?? "Add failed"),
  });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Admin only</p>
          <h1 className="mt-1 text-2xl font-semibold">Outsider Borrowers</h1>
          <p className="text-sm text-muted-foreground">People outside the fund who borrowed money. Not visible to regular members.</p>
        </div>
        <Button onClick={() => setOpen((v) => !v)}>
          <UserPlus2 className="mr-1 h-4 w-4" /> {open ? "Close" : "Add Outsider Borrower"}
        </Button>
      </header>

      {open && (
        <form onSubmit={(e) => { e.preventDefault(); add.mutate(); }} className="grid gap-2 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
          <Field label="Full name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
          <Field label="Contact number"><Input value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} /></Field>
          <Field label="Address" full><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
          <Field label="Email / Messenger"><Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label="Referred by / Guarantor (member)">
            <select className="h-9 w-full rounded-md border border-input bg-card px-2 text-sm"
              value={form.referred_by_member_id}
              onChange={(e) => {
                const id = e.target.value;
                const m = (members ?? []).find((x: any) => x.id === id);
                setForm({ ...form, referred_by_member_id: id, referred_by_name: m ? m.name : form.referred_by_name });
              }}>
              <option value="">— None / custom —</option>
              {(members ?? []).map((m: any) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <Field label="Or custom name"><Input value={form.referred_by_name} onChange={(e) => setForm({ ...form, referred_by_name: e.target.value, referred_by_member_id: "" })} /></Field>
          <Field label="Relationship to guarantor"><Input value={form.relationship} onChange={(e) => setForm({ ...form, relationship: e.target.value })} /></Field>
          <Field label="Notes" full><Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
          <div className="sm:col-span-2"><Button type="submit" disabled={add.isPending}>Save</Button></div>
        </form>
      )}

      {/* Mobile cards */}
      <div className="space-y-2 sm:hidden">
        {isLoading && <p className="text-center text-sm text-muted-foreground">Loading…</p>}
        {!isLoading && (data ?? []).length === 0 && <p className="text-center text-sm text-muted-foreground">No outsider borrowers yet.</p>}
        {(data ?? []).map((b: any) => (
          <div key={b.id} {...openCard("/lender/outsiders/$id", b.id)} className="rounded-lg border border-border bg-card p-3 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Link to="/lender/outsiders/$id" params={{ id: b.id }} className="block truncate font-medium hover:underline">{b.name}</Link>
                <div className="mt-0.5 text-xs capitalize text-muted-foreground">{b.status}</div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
              <div><dt className="text-muted-foreground">Balance</dt><dd className={cn("tabular-nums", b._balance > 0 && "text-destructive font-medium")}>{peso(b._balance)}</dd></div>
              <div><dt className="text-muted-foreground">Int. Paid</dt><dd className="tabular-nums">{peso(b._interestPaid)}</dd></div>
              <div><dt className="text-muted-foreground">Int. Due</dt><dd className={cn("tabular-nums", b._interestDue > 0 && "text-destructive font-medium")}>{peso(b._interestDue)}</dd></div>
              {b._creditBalance > 0 && (
                <div className="col-span-3"><dt className="text-muted-foreground">Overpayment Credit</dt><dd className="tabular-nums text-success">{peso(b._creditBalance)}</dd></div>
              )}
            </dl>
          </div>
        ))}
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto rounded-lg border border-border bg-card sm:block">
        <table className="w-full text-sm">
          <thead className="bg-secondary/50">
            <tr>{["Name", "Loan Balance", "Interest Paid", "Interest Due", "Overpayment Credit", "Status", ""].map((h) => (
              <th key={h} className="border-b border-border px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">{h}</th>
            ))}</tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={7} className="px-3 py-6 text-center text-muted-foreground">Loading…</td></tr>}
            {!isLoading && (data ?? []).length === 0 && <tr><td colSpan={7} className="px-3 py-6 text-center text-muted-foreground">No outsider borrowers yet.</td></tr>}
            {(data ?? []).map((b: any) => (
              <tr key={b.id} {...openCard("/lender/outsiders/$id", b.id)} className="border-b border-border last:border-0 hover:bg-secondary/30">
                <td className="px-3 py-2 font-medium">
                  <Link to="/lender/outsiders/$id" params={{ id: b.id }} className="hover:underline">{b.name}</Link>
                </td>
                <td className={cn("px-3 py-2 tabular-nums", b._balance > 0 && "text-destructive font-medium")}>{peso(b._balance)}</td>
                <td className="px-3 py-2 tabular-nums">{peso(b._interestPaid)}</td>
                <td className={cn("px-3 py-2 tabular-nums", b._interestDue > 0 && "text-destructive font-medium")}>{peso(b._interestDue)}</td>
                <td className={cn("px-3 py-2 tabular-nums", b._creditBalance > 0 && "text-success font-medium")}>{peso(b._creditBalance ?? 0)}</td>
                <td className="px-3 py-2 capitalize">{b.status}</td>
                <td className="px-3 py-2 text-right">
                  <ChevronRight className="ml-auto h-4 w-4 text-muted-foreground" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}


function Field({ label, full, children }: { label: string; full?: boolean; children: React.ReactNode }) {
  return (
    <label className={cn("block space-y-1", full && "sm:col-span-2")}>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
