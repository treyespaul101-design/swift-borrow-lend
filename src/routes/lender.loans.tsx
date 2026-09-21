import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/PlaceholderPage";
import { HandCoins } from "lucide-react";

import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/lender/loans")({
  head: () => pageMeta("Member Loans", "Review active and completed Best Duo Sinking Fund member loans."),
  component: () => (
    <PlaceholderPage
      title="Member Loans"
      description="Loan management is accessible from each member profile. A consolidated cross-member loan register is planned."
      icon={HandCoins}
    />
  ),
});
