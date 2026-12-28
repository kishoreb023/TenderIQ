import { useCallback, useEffect, useState } from "react";
import type { AuthUser } from "@/services/auth";
import { getSession, logout as doLogout, updateProfile } from "@/services/auth";

/** Reads the demo session and stays in sync across tabs/components. */
export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => setUser(getSession());
    sync();
    setReady(true);
    window.addEventListener("tenderiq-auth-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("tenderiq-auth-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const logout = useCallback(() => doLogout(), []);
  const saveProfile = useCallback((update: Partial<AuthUser>) => updateProfile(update), []);

  return { user, ready, isAuthenticated: Boolean(user), logout, saveProfile };
}
