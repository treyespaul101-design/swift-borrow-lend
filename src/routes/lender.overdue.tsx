import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/PlaceholderPage";
import { AlertTriangle } from "lucide-react";

export const Route = createFileRoute("/lender/overdue")({
  head: () => ({ meta: [{ title: "Overdue Loans — Admin" }] }),
  component: () => (
    <PlaceholderPage title="Overdue Loans" description="Overdue loan tracking view is planned." icon={AlertTriangle} />
  ),
});
