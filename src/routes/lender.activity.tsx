import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/PlaceholderPage";
import { History } from "lucide-react";

export const Route = createFileRoute("/lender/activity")({
  head: () => ({ meta: [{ title: "Activity Logs — Admin" }] }),
  component: () => (
    <PlaceholderPage title="Activity Logs" description="Activity log stream is coming soon." icon={History} />
  ),
});
