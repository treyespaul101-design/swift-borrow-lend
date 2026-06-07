import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getCurrentUser, type CurrentUser } from "@/lib/auth.functions";
import { logout as logoutFn } from "@/lib/auth.functions";
import { useNavigate } from "@tanstack/react-router";

export function useCurrentUser() {
  const fn = useServerFn(getCurrentUser);
  return useQuery<CurrentUser>({
    queryKey: ["currentUser"],
    queryFn: () => fn(),
    staleTime: 30_000,
  });
}

export function useSignOut() {
  const fn = useServerFn(logoutFn);
  const qc = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await fn();
    qc.setQueryData(["currentUser"], null);
    await qc.invalidateQueries();
    navigate({ to: "/auth", replace: true });
  };
}
