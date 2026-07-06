import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/PlaceholderPage";
import { BarChart3 } from "lucide-react";

export const Route = createFileRoute("/lender/reports")({
  head: () => ({ meta: [{ title: "Reports & Analytics — Admin" }] }),
  component: () => (
    <PlaceholderPage title="Reports & Analytics" description="Rich reporting is coming soon." icon={BarChart3} />
  ),
});
