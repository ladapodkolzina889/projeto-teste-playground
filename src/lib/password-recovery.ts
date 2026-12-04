import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";

let recoveryUserId: string | null = null;
const listeners = new Set<() => void>();
function setRecoveryUser(id: string | null) {
  recoveryUserId = id;
  listeners.forEach(listener => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

// Register early, before the auth initialization has completed.
// Only the verified Supabase recovery event authorizes the recovery form.
if (typeof window !== "undefined") {
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") setRecoveryUser(session?.user.id ?? null);
    else if (event === "SIGNED_OUT" || (session?.user.id && recoveryUserId && session.user.id !== recoveryUserId)) setRecoveryUser(null);
  });
}
export function useRecoveryUserId() {
  return useSyncExternalStore(subscribe, () => recoveryUserId, () => null);
}
export function clearRecoveryUser() { setRecoveryUser(null); }
