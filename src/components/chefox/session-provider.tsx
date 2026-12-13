import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { endApiSession, loadCurrentUser, toSession, type ChefoxSession, type ChefoxUser } from "@/lib/chefox/api";

type SessionContextValue = {
  session: ChefoxSession | null;
  loading: boolean;
  user: ChefoxUser | null;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | undefined>(undefined);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<ChefoxSession | null>(null);
  const [user, setUser] = useState<ChefoxUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    let mounted = true;
    let latestRequest = 0;

    const sync = async () => {
      const requestId = ++latestRequest;
      const result = await loadCurrentUser();
      // Ignore an older request if a newer login/logout event has already
      // started another session check. This prevents stale unauthenticated
      // responses from overwriting a newly established session.
      if (!mounted || requestId !== latestRequest) return;
      setUser(result?.user ?? null);
      setSession(result ? toSession(result.user) : null);
      setLoading(false);
    };

    void sync();
    const changed = () => {
      void sync();
      void queryClient.invalidateQueries();
      void router.invalidate();
    };
    window.addEventListener("chefox-auth-change", changed);

    return () => {
      mounted = false;
      latestRequest += 1;
      window.removeEventListener("chefox-auth-change", changed);
    };
  }, [queryClient, router]);

  const signOut = async () => {
    await endApiSession();
    setSession(null);
    setUser(null);
    void queryClient.clear();
    void router.navigate({ to: "/" });
  };

  return (
    <SessionContext.Provider value={{ session, loading, user, signOut }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}
