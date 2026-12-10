import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { getAccessToken, loadCurrentUser, setAccessToken, toSession, type ChefoxSession, type ChefoxUser } from "@/lib/chefox/api";
type SessionContextValue = { session: ChefoxSession | null; loading: boolean; user: ChefoxUser | null; signOut: () => void };
const SessionContext = createContext<SessionContextValue | undefined>(undefined);
export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<ChefoxSession | null>(null);
  const [user, setUser] = useState<ChefoxUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const queryClient = useQueryClient();
  useEffect(() => {
    let mounted = true;
    const sync = async () => {
      const result = await loadCurrentUser();
      if (!mounted) return;
      setUser(result?.user ?? null);
      const token = getAccessToken();
      setSession(result && token ? toSession(result.user, token) : null);
      setLoading(false);
    };
    void sync();
    const changed = () => { void sync(); void queryClient.invalidateQueries(); void router.invalidate(); };
    window.addEventListener("chefox-auth-change", changed);
    window.addEventListener("storage", changed);
    return () => { mounted = false; window.removeEventListener("chefox-auth-change", changed); window.removeEventListener("storage", changed); };
  }, [queryClient, router]);
  const signOut = () => { setAccessToken(null); setSession(null); setUser(null); void queryClient.clear(); void router.navigate({ to: "/" }); };
  return <SessionContext.Provider value={{ session, loading, user, signOut }}>{children}</SessionContext.Provider>;
}
export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}
