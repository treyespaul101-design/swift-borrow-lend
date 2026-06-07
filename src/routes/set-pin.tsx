import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { setMyPin } from "@/lib/auth.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/set-pin")({
  head: () => ({ meta: [{ title: "Set your PIN" }] }),
  component: SetPinPage,
});

function SetPinPage() {
  const fn = useServerFn(setMyPin);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const mut = useMutation({
    mutationFn: (v: { pin: string }) => fn({ data: v }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["currentUser"] });
      navigate({ to: "/borrower", replace: true });
    },
  });

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 py-8">
      <div className="text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-md bg-primary text-primary-foreground">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Create your PIN</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose a 4-digit PIN. Admin cannot view this PIN after you set it.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setErr(null);
          if (pin.length !== 4) return setErr("PIN must be 4 digits");
          if (pin === "0000") return setErr("PIN cannot be 0000");
          if (pin !== confirm) return setErr("PINs do not match");
          mut.mutate({ pin });
        }}
        className="space-y-3 rounded-lg border border-border bg-card p-6 shadow-sm"
      >
        <PinField value={pin} onChange={setPin} placeholder="New PIN" />
        <PinField value={confirm} onChange={setConfirm} placeholder="Confirm PIN" />
        <Button type="submit" className="w-full" disabled={mut.isPending}>
          {mut.isPending ? "Saving…" : "Save PIN"}
        </Button>
        {(err || mut.error) && (
          <p className="text-sm text-destructive">{err ?? (mut.error as Error).message}</p>
        )}
      </form>
    </div>
  );
}

function PinField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative">
      <KeyRound className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="password"
        inputMode="numeric"
        maxLength={4}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 4))}
        className="pl-8 tracking-widest"
      />
    </div>
  );
}
