import { useNavigate } from "@tanstack/react-router";
import type { MouseEvent } from "react";

/** Props that make a whole card or table row open a profile. Inner controls keep working. */
export function useOpenCard() {
  const navigate = useNavigate();
  return (to: "/lender/members/$id" | "/lender/outsiders/$id" | "/lender/personal/$id", id: string) => ({
    onClick: (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("a,button,input,select")) return;
      void navigate({ to, params: { id } });
    },
    "data-clickable": true,
  });
}
