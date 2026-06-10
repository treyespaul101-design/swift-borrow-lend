import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/lender/outsiders")({
  head: () => ({ meta: [{ title: "Outsider Borrowers — Admin" }] }),
  component: () => <Outlet />,
});
