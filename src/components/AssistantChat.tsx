import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send, X } from "lucide-react";
import { askAssistant } from "@/lib/assistant.functions";
import { useCurrentUser } from "@/lib/use-auth";

type Msg = { role: "user" | "assistant"; content: string };

export function AssistantChat() {
  const { data: user } = useCurrentUser();
  const ask = useServerFn(askAssistant);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [msgs, busy, open]);
  if (user?.kind !== "admin") return null;

  const send = async () => {
    const q = text.trim();
    if (!q || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content: q }];
    setMsgs(next); setText(""); setBusy(true);
    try {
      // The server accepts the last 12 messages.
      const { reply } = await ask({ data: { messages: next.slice(-11).map((m) => ({ ...m, content: m.content.slice(0, 4000) })) } });
      setMsgs([...next, { role: "assistant", content: reply }]);
    } catch {
      setMsgs([...next, { role: "assistant", content: "Something went wrong. Please try again." }]);
    } finally { setBusy(false); }
  };

  return (
    <div className="no-print fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2">
      {open && (
        <div className="flex h-[70dvh] max-h-[32rem] w-[calc(100vw-2rem)] max-w-sm flex-col rounded-2xl border border-border bg-popover shadow-card">
          <p className="border-b border-border p-3 font-semibold">Fund helper</p>
          <div className="flex-1 space-y-2 overflow-y-auto p-3 text-sm" aria-live="polite">
            {msgs.length === 0 && <p className="text-muted-foreground">Ask in English, Tagalog or Bisaya. Example: “Pila ang cash on hand?” Answers can be wrong, so check important figures.</p>}
            {msgs.map((m, i) => (
              <p key={i} className={`whitespace-pre-wrap rounded-xl p-2 ${m.role === "user" ? "ml-8 bg-primary text-primary-foreground" : "mr-8 bg-muted"}`}>{m.content}</p>
            ))}
            {busy && <p className="text-muted-foreground">Thinking…</p>}
            <div ref={end} />
          </div>
          <div className="flex gap-2 border-t border-border p-2">
            <input aria-label="Your question" value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && void send()} placeholder="Type your question…" className="h-11 min-w-0 flex-1 rounded-xl border border-input bg-card px-3 text-sm" />
            <button type="button" aria-label="Send" disabled={busy} onClick={() => void send()} className="grid h-11 w-11 place-items-center rounded-xl bg-primary text-primary-foreground"><Send className="h-4 w-4" /></button>
          </div>
        </div>
      )}
      <button type="button" aria-label={open ? "Close helper" : "Open helper"} onClick={() => setOpen(!open)} className="grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-card">
        {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
      </button>
    </div>
  );
}
