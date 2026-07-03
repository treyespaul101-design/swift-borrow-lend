import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/lender/personal")({
  head: () => ({ meta: [{ title: "Personal Loans — Admin" }] }),
  component: () => <Outlet />,
});
