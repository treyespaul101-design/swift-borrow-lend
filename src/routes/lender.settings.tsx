import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/PlaceholderPage";
import { Settings } from "lucide-react";

export const Route = createFileRoute("/lender/settings")({
  head: () => ({ meta: [{ title: "Settings — Admin" }] }),
  component: () => (
    <PlaceholderPage title="Settings" description="Admin settings will live here." icon={Settings} />
  ),
});
