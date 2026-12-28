import { useEffect } from "react";
import { Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/app")({
  component: AppLayout,
});

/**
 * Client-side demo guard. When backend authentication is added, replace this
 * with a real session check (or a router `beforeLoad` redirect).
 */
function AppLayout() {
  const { ready, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (ready && !isAuthenticated) navigate({ to: "/login" });
  }, [ready, isAuthenticated, navigate]);

  return (
    <DashboardLayout>
      <Outlet />
    </DashboardLayout>
  );
}
