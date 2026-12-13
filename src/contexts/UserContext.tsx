// contexts/UserContext.tsx
"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { createClient } from "@/lib/supabase/client";
import { User, UserMetadata } from "@supabase/supabase-js";
import { hasAccess, type AccessLevel } from "@/lib/roles";

interface UserContextValue {
  user: User | null;
  userMetadata: UserMetadata | null;
  /** For showing admin tools only: the server checks access on every request */
  accessLevel: AccessLevel | null;
  isAdmin: boolean;
  isOwner: boolean;
  loading: boolean;
  refreshUser: () => Promise<void>;
}

async function fetchAccessLevel(): Promise<AccessLevel | null> {
  try {
    const res = await fetch("/api/me", { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { level?: AccessLevel | null };
    return data.level ?? null;
  } catch {
    return null;
  }
}

const UserContext = createContext<UserContextValue | undefined>(undefined);

export function UserProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userMetadata, setUserMetadata] = useState<UserMetadata | null>(null);
  const [accessLevel, setAccessLevel] = useState<AccessLevel | null>(null);
  const [loading, setLoading] = useState(true);

  // Lazy state keeps one client per provider, so the effect below runs once.
  const [supabase] = useState(() => createClient());

  const fetchUser = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.auth.getUser();
    if (!error && data.user) {
      setUser(data.user);
      setUserMetadata(data.user.user_metadata ?? null);
      setAccessLevel(await fetchAccessLevel());
    } else {
      setUser(null);
      setUserMetadata(null);
      setAccessLevel(null);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchUser();
    // Optional: listen to auth changes
    const { data: listener } = supabase.auth.onAuthStateChange(() => {
      fetchUser();
    });
    return () => {
      listener.subscription.unsubscribe();
    };
  }, [fetchUser, supabase]);

  return (
    <UserContext.Provider
      value={{
        user,
        userMetadata,
        accessLevel,
        isAdmin: hasAccess(accessLevel, "admin"),
        isOwner: accessLevel === "owner",
        loading,
        refreshUser: fetchUser,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (!context) throw new Error("useUser must be used within a UserProvider");
  return context;
}
