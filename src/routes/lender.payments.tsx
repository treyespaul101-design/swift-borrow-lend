import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/PlaceholderPage";
import { Receipt } from "lucide-react";

export const Route = createFileRoute("/lender/payments")({
  head: () => ({ meta: [{ title: "Payments — Admin" }] }),
  component: () => (
    <PlaceholderPage title="Payments" description="Unified payments ledger is coming soon." icon={Receipt} />
  ),
});
