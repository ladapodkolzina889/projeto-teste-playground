import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { destinationForRole, parseAuthRole } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    const { data: rawRole, error: roleError } = await supabase.rpc("current_app_role");
    const role = parseAuthRole(rawRole);
    if (roleError || !role) throw redirect({ to: "/auth" });
    const destination = destinationForRole(role);
    if (location.pathname.replace(/\/$/, "") !== destination) throw redirect({ to: destination });
    return { user: data.user, role };
  },
  component: Outlet,
});
