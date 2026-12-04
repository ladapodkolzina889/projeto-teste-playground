import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { parseAuthRole, type AuthRole } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { useRecoveryUserId } from "@/lib/password-recovery";

interface AuthContextValue {
  user: User | null;
  role: AuthRole | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<AuthRole | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const recoveryUserId = useRecoveryUserId();
  useEffect(() => {
    if (recoveryUserId) void navigate({ to: "/auth", search: { mode: "reset" }, replace: true });
  }, [recoveryUserId, navigate]);

  useEffect(() => {
    let active = true;

    const syncUser = async (nextUser: User | null) => {
      if (!nextUser) {
        if (!active) return;
        setUser(null);
        setRole(null);
        setLoading(false);
        return;
      }

      const { data, error } = await supabase.rpc("current_app_role");

      if (!active) return;
      if (error) console.error("Não foi possível ler o papel do utilizador", error);
      setUser(nextUser);
      setRole(error ? null : parseAuthRole(data));
      setLoading(false);
    };

    void supabase.auth.getUser().then(({ data }) => syncUser(data.user));

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED" && event !== "TOKEN_REFRESHED" && event !== "PASSWORD_RECOVERY") return;
      // Do not call Supabase APIs inside the auth-state callback lock.
      setTimeout(() => {
        if (!active) return;
        void syncUser(session?.user ?? null);
        if (event === "SIGNED_OUT") queryClient.clear();
        void router.invalidate();
        if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
      }, 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [queryClient, router]);

  const signOut = useCallback(async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error("Não foi possível terminar a sessão. Tente novamente.");
      return;
    }
    await navigate({ to: "/auth", replace: true });
  }, [navigate, queryClient]);

  const value = useMemo(() => ({ user, role, loading, signOut }), [user, role, loading, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth deve ser usado dentro de AuthProvider");
  return context;
}
