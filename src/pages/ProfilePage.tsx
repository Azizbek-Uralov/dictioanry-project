import { useEffect, useMemo, useState } from "react";
import { extractApiErrorMessage } from "../api/client";
import { authApi } from "../api/endpoints";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";
import { Skeleton } from "../components/ui/Skeleton";
import { useAuth } from "../context/auth-context";
import type { UserProfile } from "../types/api";

export default function ProfilePage() {
  const { user: contextUser } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(contextUser);
  const [loading, setLoading] = useState(!contextUser);
  const [error, setError] = useState("");

  async function loadProfile(signal?: AbortSignal) {
    setLoading(true);
    setError("");
    try {
      const data = await authApi.me(signal);
      if (!signal?.aborted) setProfile(data);
    } catch (err) {
      if (signal?.aborted) return;
      setError(extractApiErrorMessage(err, "Profilni yuklab bo'lmadi."));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void loadProfile(controller.signal);
    return () => controller.abort();
  }, []);

  const groupedPermissions = useMemo(() => {
    const list = profile?.permissions ?? [];
    const groups = new Map<string, string[]>();
    for (const perm of list) {
      const [resource, action] = perm.split(":");
      if (!resource || !action) continue;
      const current = groups.get(resource) ?? [];
      current.push(action);
      groups.set(resource, current);
    }
    return Array.from(groups.entries())
      .map(([resource, actions]) => ({
        resource,
        actions: actions.sort(),
      }))
      .sort((a, b) => a.resource.localeCompare(b.resource));
  }, [profile]);

  if (loading && !profile) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error && !profile) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
        <p className="text-sm font-medium text-[#B91C1C]">{error}</p>
        <div className="mt-4">
          <Button variant="secondary" onClick={() => void loadProfile()}>
            Qayta urinish
          </Button>
        </div>
      </div>
    );
  }

  if (!profile) return null;

  const fullName = `${profile.firstName} ${profile.lastName}`.trim();
  const initials =
    `${profile.firstName?.[0] ?? ""}${profile.lastName?.[0] ?? ""}`.toUpperCase() ||
    profile.username[0]?.toUpperCase() ||
    "U";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profil"
        description="Hisob ma'lumotlari, rollar va ruxsatlar."
      />

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <div className="flex flex-wrap items-center gap-5">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#2F55D4] font-serif text-2xl font-semibold text-white">
            {initials}
          </div>
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#0F172A]">
              {fullName || profile.username}
            </h2>
            <p className="text-sm text-[#475569]">@{profile.username}</p>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-[#E2E8F0] pt-6 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
              Telefon
            </dt>
            <dd className="mt-1 text-sm font-medium text-[#0F172A]">
              {profile.phoneNumber || "-"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
              Tug'ilgan sana
            </dt>
            <dd className="mt-1 text-sm font-medium text-[#0F172A]">
              {profile.birthDate ? profile.birthDate.slice(0, 10) : "-"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
              Jinsi
            </dt>
            <dd className="mt-1 text-sm font-medium text-[#0F172A]">
              {profile.gender === "female" ? "Ayol" : "Erkak"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
              Rollar
            </dt>
            <dd className="mt-1 flex flex-wrap gap-1.5">
              {profile.roles.length === 0 ? (
                <span className="text-sm text-[#475569]">-</span>
              ) : (
                profile.roles.map((r) => (
                  <Badge key={r.id} variant="indigo">
                    {r.title}
                  </Badge>
                ))
              )}
            </dd>
          </div>
        </dl>
      </section>

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
            Ruxsatlar
          </h2>
          <Badge variant="neutral">
            Jami {profile.permissions.length} ta
          </Badge>
        </div>

        {groupedPermissions.length === 0 ? (
          <p className="text-sm text-[#475569]">Ruxsatlar mavjud emas.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {groupedPermissions.map((group) => (
              <div
                key={group.resource}
                className="rounded-xl border border-[#E2E8F0] p-4"
              >
                <p className="text-sm font-semibold text-[#0F172A]">
                  {group.resource}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {group.actions.map((action) => (
                    <Badge key={action} variant="green">
                      {action}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
