import type { ReactNode } from "react";
import { useAuth } from "../context/auth-context";

interface CanProps {
  permission?: string;
  anyOf?: readonly string[];
  fallback?: ReactNode;
  children: ReactNode;
}

export function Can({ permission, anyOf, fallback = null, children }: CanProps) {
  const { can, canAny } = useAuth();

  if (permission && !can(permission)) {
    return <>{fallback}</>;
  }
  if (anyOf && !canAny(anyOf)) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
}
