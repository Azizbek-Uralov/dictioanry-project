import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { useAuth } from "../context/auth-context";
import { hasAnyAdminGetAllPermission } from "../lib/permissions";
import ForbiddenPage from "../pages/ForbiddenPage";

function FullscreenLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F1F5F9] p-6">
      <div className="flex flex-col items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white px-8 py-6 shadow-sm">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#2F55D4] border-t-transparent" />
        <p className="text-sm font-medium text-[#475569]">Yuklanmoqda...</p>
      </div>
    </div>
  );
}

export function NoAdminAccessScreen() {
  const { user, signOut } = useAuth();

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F1F5F9] p-6">
      <section className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-[#B91C1C]">
          <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6">
            <path
              d="M12 9v4m0 4h.01M10.3 3.9L2.5 17.5a2 2 0 001.7 3h15.6a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0Z"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <h1 className="font-serif text-2xl font-semibold text-[#0F172A]">
          Kirish huquqi yo'q
        </h1>
        <p className="mt-2 text-sm text-[#475569]">
          Sizda admin panelga kirish huquqi yo'q.
          {user ? ` (${user.username})` : ""}
        </p>
        <button
          type="button"
          onClick={() => void signOut()}
          className="mt-6 inline-flex h-11 items-center justify-center rounded-[10px] bg-[#B91C1C] px-5 text-sm font-medium text-white transition hover:bg-red-800"
        >
          Chiqish
        </button>
      </section>
    </main>
  );
}

export function PrivateRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading, permissions } = useAuth();
  const location = useLocation();

  if (loading) {
    return <FullscreenLoading />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/sign-in" state={{ from: location }} replace />;
  }

  if (!hasAnyAdminGetAllPermission(permissions)) {
    return <NoAdminAccessScreen />;
  }

  return <>{children}</>;
}

export function PublicRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <FullscreenLoading />;
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

export function PermissionRoute({
  permission,
  anyOf,
  children,
}: {
  permission?: string;
  anyOf?: readonly string[];
  children: ReactNode;
}) {
  const { can, canAny } = useAuth();

  if (permission && !can(permission)) {
    return <ForbiddenPage />;
  }
  if (anyOf && !canAny(anyOf)) {
    return <ForbiddenPage />;
  }

  return <>{children}</>;
}
