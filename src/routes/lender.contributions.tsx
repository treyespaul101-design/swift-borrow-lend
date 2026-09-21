import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/PlaceholderPage";
import { Wallet } from "lucide-react";

import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/lender/contributions")({
  head: () => pageMeta("Contributions", "Review member contributions recorded in Best Duo Sinking Fund."),
  component: () => (
    <PlaceholderPage
      title="Contributions"
      description="Contribution management lives inside each member profile today. A dedicated global view is on the roadmap."
      icon={Wallet}
    />
  ),
});
