import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/lender/personal")({
  component: () => <Outlet />,
});
