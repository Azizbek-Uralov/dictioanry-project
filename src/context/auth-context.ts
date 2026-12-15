import { createContext, useContext } from "react";
import type { UserProfile } from "../types/api";

export interface AuthContextValue {
  user: UserProfile | null;
  permissions: string[];
  isAuthenticated: boolean;
  loading: boolean;
  signIn: (login: string, password: string) => Promise<string[]>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  can: (permission: string) => boolean;
  canAny: (requiredPermissions: readonly string[]) => boolean;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
