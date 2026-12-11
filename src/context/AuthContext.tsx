import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

interface AuthContextType {
  permissions: string[];
  isAuthenticated: boolean;
  loading: boolean;
  login: (permissions: string[]) => void;
  logout: () => void;
  hasPermission: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [permissions, setPermissions] = useState<string[]>([]);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedPermissions = localStorage.getItem("permissions");

    if (savedPermissions) {
      try {
        const parsed: unknown = JSON.parse(savedPermissions);

        if (
          Array.isArray(parsed) &&
          parsed.every((item) => typeof item === "string")
        ) {
          setPermissions(parsed);
          setIsAuthenticated(true);
        }
      } catch {
        localStorage.removeItem("permissions");
      }
    }

    setLoading(false);
  }, []);

  function login(newPermissions: string[]) {
    setPermissions(newPermissions);
    setIsAuthenticated(true);
    localStorage.setItem("permissions", JSON.stringify(newPermissions));
  }

  function logout() {
    setPermissions([]);
    setIsAuthenticated(false);
    localStorage.removeItem("permissions");
  }

  function hasPermission(permission: string) {
    return permissions.includes(permission);
  }

  return (
    <AuthContext.Provider
      value={{
        permissions,
        isAuthenticated,
        loading,
        login,
        logout,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
