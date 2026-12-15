import { useCallback, useEffect, useState, type ReactNode } from "react";
import { registerAuthHandlers } from "../api/client";
import { authApi } from "../api/endpoints";
import type { UserProfile } from "../types/api";
import { AuthContext } from "./auth-context";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    setUser(null);
    setPermissions([]);
  }, []);

  const refreshProfile = useCallback(async () => {
    const profile = await authApi.me();
    setUser(profile);
    setPermissions(Array.isArray(profile.permissions) ? profile.permissions : []);
  }, []);

  useEffect(() => {
    registerAuthHandlers({
      onPermissionsRefreshed: (nextPermissions) => {
        setPermissions(nextPermissions);
      },
      onUnauthorized: () => {
        clearSession();
      },
    });
  }, [clearSession]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function bootstrap() {
      try {
        const profile = await authApi.me(controller.signal);
        if (!active) return;
        setUser(profile);
        setPermissions(
          Array.isArray(profile.permissions) ? profile.permissions : [],
        );
      } catch {
        if (!active || controller.signal.aborted) return;
        clearSession();
      } finally {
        if (active) setLoading(false);
      }
    }

    void bootstrap();

    return () => {
      active = false;
      controller.abort();
    };
  }, [clearSession]);

  const signIn = useCallback(async (login: string, password: string) => {
    const result = await authApi.signIn(login, password);
    const nextPermissions = Array.isArray(result.permissions)
      ? result.permissions
      : [];
    setPermissions(nextPermissions);
    try {
      const profile = await authApi.me();
      setUser(profile);
      if (Array.isArray(profile.permissions)) {
        setPermissions(profile.permissions);
        return profile.permissions;
      }
    } catch {
      // signIn allaqachon permissions qaytardi
    }
    return nextPermissions;
  }, []);

  const signOut = useCallback(async () => {
    try {
      await authApi.signOut();
    } catch {
      // cookie muddati tugagan bo'lsa ham mahalliy sessiyani tozalaymiz
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const can = useCallback(
    (permission: string) => permissions.includes(permission),
    [permissions],
  );

  const canAny = useCallback(
    (requiredPermissions: readonly string[]) =>
      requiredPermissions.some((p) => permissions.includes(p)),
    [permissions],
  );

  const isAuthenticated = user !== null || permissions.length > 0;

  return (
    <AuthContext.Provider
      value={{
        user,
        permissions,
        isAuthenticated,
        loading,
        signIn,
        signOut,
        refreshProfile,
        can,
        canAny,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
