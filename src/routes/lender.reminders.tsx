import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/PlaceholderPage";
import { BellRing } from "lucide-react";

export const Route = createFileRoute("/lender/reminders")({
  head: () => ({ meta: [{ title: "Interest Reminders — Admin" }] }),
  component: () => (
    <PlaceholderPage
      title="Interest Reminders"
      description="Monthly interest reminders are surfaced on the dashboard. A dedicated reminders workspace is on the way."
      icon={BellRing}
    />
  ),
});
