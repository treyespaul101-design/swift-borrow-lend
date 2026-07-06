import { createFileRoute } from "@tanstack/react-router";
import { PlaceholderPage } from "@/components/PlaceholderPage";
import { HandCoins } from "lucide-react";

export const Route = createFileRoute("/lender/loans")({
  head: () => ({ meta: [{ title: "Member Loans — Admin" }] }),
  component: () => (
    <PlaceholderPage
      title="Member Loans"
      description="Loan management is accessible from each member profile. A consolidated cross-member loan register is planned."
      icon={HandCoins}
    />
  ),
});
