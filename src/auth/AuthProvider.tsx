
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import type { Session, User } from "@supabase/supabase-js";

import { supabase } from "../lib/supabase";
import {
  getLocalAccountMetadata,
  type LocalAccountMetadata,
} from "../map/memory/data/memoryDatabase";

type AuthStatus =
  | "loading"
  | "authenticated"
  | "local-access"
  | "claim-required"
  | "account-mismatch"
  | "signed-out";

interface AuthState {
  status: AuthStatus;
  user: User | null;
  localAccount: LocalAccountMetadata | null;
}

interface AuthContextValue extends AuthState {
  refreshAuthState: () => Promise<void>;
  isRecoveringPassword: boolean;
  finishPasswordRecovery: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [authState, setAuthState] = useState<AuthState>({
    status: "loading",
    user: null,
    localAccount: null,
  });
  
const [isRecoveringPassword, setIsRecoveringPassword] = useState(false);
const finishPasswordRecovery = useCallback(() => {
  setIsRecoveringPassword(false);
}, []);

  const updateAuthState = useCallback(
    async (session: Session | null) => {
      const metadata = await getLocalAccountMetadata();

      if (!session) {
        setAuthState({
          status: metadata ? "local-access" : "signed-out",
          user: null,
          localAccount: metadata ?? null,
        });
        return;
      }

      if (!metadata) {
        setAuthState({
          status: "claim-required",
          user: session.user,
          localAccount: null,
        });
        return;
      }

      if (metadata.accountId !== session.user.id) {
        setAuthState({
          status: "account-mismatch",
          user: session.user,
          localAccount: metadata,
        });
        return;
      }

      setAuthState({
        status: "authenticated",
        user: session.user,
        localAccount: metadata,
      });
    },
    []
  );

  const refreshAuthState = useCallback(async () => {
    try {
      const { data, error } = await supabase.auth.getSession();

      if (error) {
        await updateAuthState(null);
        return;
      }

      await updateAuthState(data.session);
    } catch {
      // If Supabase is unavailable, retain access to the
      // account already associated with this local database.
      await updateAuthState(null);
    }
  }, [updateAuthState]);

useEffect(() => {
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") {
      setIsRecoveringPassword(true);
    }

    if (event === "SIGNED_OUT") {
      setIsRecoveringPassword(false);
    }

    void updateAuthState(session);
  });

  void refreshAuthState();

  return () => {
    subscription.unsubscribe();
  };
}, [refreshAuthState, updateAuthState]);
  return (
    <AuthContext.Provider
value={{
  ...authState,
  refreshAuthState,
  isRecoveringPassword,
  finishPasswordRecovery,
}}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}
