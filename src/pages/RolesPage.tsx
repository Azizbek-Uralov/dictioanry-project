import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { extractApiErrorMessage } from "../api/client";
import { permissionsApi, rolesApi } from "../api/endpoints";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { FormField, Input, Textarea } from "../components/ui/FormField";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { Skeleton } from "../components/ui/Skeleton";
import { useAuth } from "../context/auth-context";
import { useToast } from "../context/toast-context";
import type { PermissionItem, RoleDetail, RoleItem } from "../types/api";

const RESOURCE_ROWS: { resource: string; label: string }[] = [
  { resource: "user", label: "Foydalanuvchi" },
  { resource: "role", label: "Rol" },
  { resource: "permission", label: "Ruxsat" },
  { resource: "language", label: "Til" },
  { resource: "part-of-speech", label: "So'z turkumi" },
  { resource: "property-category", label: "Property kategoriyasi" },
  { resource: "property", label: "Property" },
  { resource: "dictionary", label: "Lug'at" },
  { resource: "word", label: "So'z" },
  { resource: "meaning", label: "Ma'no" },
  { resource: "example", label: "Misol" },
  { resource: "pronunciation-category", label: "Talaffuz kategoriyasi" },
  { resource: "pronunciation", label: "Talaffuz" },
];

const ACTION_COLUMNS: {
  key: string;
  label: string;
  actionForResource: (resource: string) => string | null;
}[] = [
  { key: "create", label: "Yaratish", actionForResource: () => "create" },
  { key: "get-all", label: "Ro'yxat", actionForResource: () => "get-all" },
  { key: "get-one", label: "Bitta", actionForResource: () => "get-one" },
  { key: "update", label: "Yangilash", actionForResource: () => "update" },
  { key: "delete", label: "O'chirish", actionForResource: () => "delete" },
  {
    key: "assign",
    label: "Biriktirish",
    actionForResource: (res) =>
      res === "user"
        ? "assign-roles"
        : res === "role"
          ? "assign-permissions"
          : null,
  },
];

const ACTION_LABEL_UZ: Record<string, string> = {
  create: "yaratish",
  "get-all": "ro'yxat",
  "get-one": "bitta",
  update: "yangilash",
  delete: "o'chirish",
  "assign-roles": "rol berish",
  "assign-permissions": "ruxsat berish",
};

export default function RolesPage() {
  const { can } = useAuth();
  const toast = useToast();

  const canCreate = can("role:create");
  const canUpdate = can("role:update");
  const canDelete = can("role:delete");
  const canAssignPermissions = can("role:assign-permissions");
  const canReadPermissions = can("permission:get-all");

  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [rolesLoading, setRolesLoading] = useState(true);
  const [rolesError, setRolesError] = useState("");

  const [allPermissions, setAllPermissions] = useState<PermissionItem[]>([]);
  const [permsError, setPermsError] = useState("");

  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [pendingRoleId, setPendingRoleId] = useState<number | null>(null);

  const [roleDetail, setRoleDetail] = useState<RoleDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const [checkedPermIds, setCheckedPermIds] = useState<number[]>([]);
  const [initialPermIds, setInitialPermIds] = useState<number[]>([]);
  const [savingMatrix, setSavingMatrix] = useState(false);

  // Role modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleItem | null>(null);
  const [roleForm, setRoleForm] = useState({ title: "", description: "" });
  const [roleFormError, setRoleFormError] = useState("");
  const [roleSubmitting, setRoleSubmitting] = useState(false);

  // Delete confirm
  const [deletingRole, setDeletingRole] = useState<RoleItem | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadRolesAndPermissions = useCallback(
    async (signal?: AbortSignal) => {
      setRolesLoading(true);
      setRolesError("");
      setPermsError("");

      try {
        const rolesData = await rolesApi.getAll(signal);
        if (signal?.aborted) return;
        setRoles(rolesData);
        setSelectedRoleId((prev) => {
          if (prev && rolesData.some((r) => r.id === prev)) return prev;
          return rolesData[0]?.id ?? null;
        });
      } catch (err) {
        if (signal?.aborted) return;
        setRolesError(extractApiErrorMessage(err, "Rollarni yuklab bo'lmadi."));
      } finally {
        if (!signal?.aborted) setRolesLoading(false);
      }

      if (canReadPermissions) {
        try {
          const permsData = await permissionsApi.getAll(signal);
          if (!signal?.aborted) setAllPermissions(permsData);
        } catch (err) {
          if (!signal?.aborted) {
            setPermsError(
              extractApiErrorMessage(
                err,
                "Ruxsatlar ro'yxatini yuklab bo'lmadi.",
              ),
            );
          }
        }
      }
    },
    [canReadPermissions],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadRolesAndPermissions(controller.signal);
    return () => controller.abort();
  }, [loadRolesAndPermissions]);

  const loadRoleDetail = useCallback(
    async (roleId: number, signal?: AbortSignal) => {
      setDetailLoading(true);
      setDetailError("");
      try {
        const data = await rolesApi.getOne(roleId, signal);
        if (signal?.aborted) return;
        setRoleDetail(data);
        const ids = data.permissions.map((p) => p.id);
        setCheckedPermIds(ids);
        setInitialPermIds(ids);
      } catch (err) {
        if (signal?.aborted) return;
        setDetailError(extractApiErrorMessage(err));
      } finally {
        if (!signal?.aborted) setDetailLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!selectedRoleId) {
      setRoleDetail(null);
      return;
    }
    const controller = new AbortController();
    void loadRoleDetail(selectedRoleId, controller.signal);
    return () => controller.abort();
  }, [selectedRoleId, loadRoleDetail]);

  const isDirty = useMemo(() => {
    if (checkedPermIds.length !== initialPermIds.length) return true;
    const set = new Set(initialPermIds);
    return checkedPermIds.some((id) => !set.has(id));
  }, [checkedPermIds, initialPermIds]);

  const permLookup = useMemo(() => {
    const source =
      allPermissions.length > 0
        ? allPermissions
        : roleDetail?.permissions ?? [];
    const map = new Map<string, PermissionItem>();
    for (const p of source) {
      map.set(`${p.resource}:${p.action}`, p);
    }
    return map;
  }, [allPermissions, roleDetail]);

  function handleSelectRole(roleId: number) {
    if (roleId === selectedRoleId) return;
    if (isDirty) {
      setPendingRoleId(roleId);
      return;
    }
    setSelectedRoleId(roleId);
  }

  function togglePerm(permId: number) {
    setCheckedPermIds((prev) =>
      prev.includes(permId)
        ? prev.filter((id) => id !== permId)
        : [...prev, permId],
    );
  }

  async function handleSaveMatrix() {
    if (!selectedRoleId) return;
    setSavingMatrix(true);
    try {
      const updated = await rolesApi.setPermissions(
        selectedRoleId,
        checkedPermIds,
      );
      const ids = updated.permissions.map((p) => p.id);
      setRoleDetail(updated);
      setCheckedPermIds(ids);
      setInitialPermIds(ids);
      toast.success("Rol ruxsatlari saqlandi.");
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    } finally {
      setSavingMatrix(false);
    }
  }

  function openCreateRole() {
    setEditingRole(null);
    setRoleForm({ title: "", description: "" });
    setRoleFormError("");
    setModalOpen(true);
  }

  function openEditRole(role: RoleItem) {
    setEditingRole(role);
    setRoleForm({
      title: role.title,
      description: role.description ?? "",
    });
    setRoleFormError("");
    setModalOpen(true);
  }

  async function handleSubmitRole(e: FormEvent) {
    e.preventDefault();
    const title = roleForm.title.trim();
    const description = roleForm.description.trim();
    if (!title) {
      setRoleFormError("Rol nomi majburiy.");
      return;
    }
    setRoleSubmitting(true);
    setRoleFormError("");
    try {
      if (editingRole) {
        await rolesApi.update(editingRole.id, {
          title,
          ...(description ? { description } : {}),
        });
        toast.success("Rol yangilandi.");
      } else {
        const created = await rolesApi.create({
          title,
          ...(description ? { description } : {}),
        });
        setSelectedRoleId(created.id);
        toast.success("Yangi rol yaratildi.");
      }
      setModalOpen(false);
      await loadRolesAndPermissions();
      if (selectedRoleId) await loadRoleDetail(selectedRoleId);
    } catch (err) {
      setRoleFormError(extractApiErrorMessage(err));
    } finally {
      setRoleSubmitting(false);
    }
  }

  async function handleDeleteRole() {
    if (!deletingRole) return;
    setDeleteLoading(true);
    setDeleteError("");
    try {
      await rolesApi.remove(deletingRole.id);
      toast.success("Rol o'chirildi.");
      if (selectedRoleId === deletingRole.id) setSelectedRoleId(null);
      setDeletingRole(null);
      await loadRolesAndPermissions();
    } catch (err) {
      setDeleteError(extractApiErrorMessage(err));
    } finally {
      setDeleteLoading(false);
    }
  }

  const matrixEditable =
    canAssignPermissions && allPermissions.length > 0 && !permsError;

  return (
    <div>
      <PageHeader
        title="Rollar"
        description="Rollar ro'yxati va ruxsat matritsasi."
        primaryAction={{
          label: "Yangi rol",
          onClick: openCreateRole,
          visible: canCreate,
        }}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_1fr]">
        {/* Left: Roles list */}
        <aside className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#475569]">
            Rollar ro'yxati
          </h2>
          {rolesLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : rolesError ? (
            <div className="space-y-3 text-sm text-[#B91C1C]">
              <p>{rolesError}</p>
              <Button
                variant="secondary"
                onClick={() => void loadRolesAndPermissions()}
              >
                Qayta urinish
              </Button>
            </div>
          ) : roles.length === 0 ? (
            <p className="text-sm text-[#475569]">Rollar topilmadi.</p>
          ) : (
            <ul className="space-y-1.5">
              {roles.map((r) => {
                const active = r.id === selectedRoleId;
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectRole(r.id)}
                      className={`w-full rounded-[10px] px-3.5 py-2.5 text-left transition ${
                        active
                          ? "bg-[#E0E7FF] text-[#2F3FA8]"
                          : "text-[#0F172A] hover:bg-slate-50"
                      }`}
                    >
                      <p className="text-sm font-semibold">{r.title}</p>
                      {r.description && (
                        <p className="mt-0.5 truncate text-xs opacity-80">
                          {r.description}
                        </p>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* Right: Permission matrix */}
        <section className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-5">
          {!selectedRoleId ? (
            <p className="text-sm text-[#475569]">
              Ruxsat matritsasini ko'rish uchun chapdan rol tanlang.
            </p>
          ) : detailLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-64" />
              <Skeleton className="h-72 w-full" />
            </div>
          ) : detailError ? (
            <div className="space-y-3">
              <p className="text-sm text-[#B91C1C]">{detailError}</p>
              <Button
                variant="secondary"
                onClick={() => void loadRoleDetail(selectedRoleId)}
              >
                Qayta urinish
              </Button>
            </div>
          ) : roleDetail ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="font-serif text-2xl font-semibold text-[#0F172A]">
                      {roleDetail.title}
                    </h2>
                    <Badge variant="indigo">
                      {checkedPermIds.length} ta ruxsat
                    </Badge>
                    {isDirty && <Badge variant="amber">Saqlanmagan</Badge>}
                  </div>
                  {roleDetail.description && (
                    <p className="mt-1 text-sm text-[#475569]">
                      {roleDetail.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {canUpdate && (
                    <Button
                      variant="secondary"
                      onClick={() => openEditRole(roleDetail)}
                    >
                      Tahrirlash
                    </Button>
                  )}
                  {canDelete && (
                    <Button
                      variant="ghost"
                      className="text-[#B91C1C] hover:bg-red-50 hover:text-[#B91C1C]"
                      onClick={() => {
                        setDeleteError("");
                        setDeletingRole(roleDetail);
                      }}
                    >
                      O'chirish
                    </Button>
                  )}
                  {canAssignPermissions && (
                    <Button
                      disabled={!isDirty || savingMatrix || !matrixEditable}
                      onClick={() => void handleSaveMatrix()}
                    >
                      {savingMatrix ? "Saqlanmoqda..." : "Saqlash"}
                    </Button>
                  )}
                </div>
              </div>

              {permsError && (
                <div
                  role="alert"
                  className="rounded-[10px] border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-[#92400E]"
                >
                  Serverdan barcha ruxsatlar ro'yxatini (`GET /permissions`)
                  olishda xatolik yuz berdi: {permsError}. Quyida ushbu rolga
                  hozir biriktirilgan ruxsatlar ko'rsatilmoqda.
                </div>
              )}

              <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                <table className="min-w-full divide-y divide-[#E2E8F0] text-left">
                  <thead className="bg-[#F8FAFC]">
                    <tr>
                      <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[#475569]">
                        Resurs
                      </th>
                      {ACTION_COLUMNS.map((col) => (
                        <th
                          key={col.key}
                          className="px-3 py-3 text-center text-xs font-semibold uppercase tracking-wider text-[#475569]"
                        >
                          {col.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] bg-white">
                    {RESOURCE_ROWS.map((row) => (
                      <tr key={row.resource} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3 text-sm font-medium text-[#0F172A]">
                          {row.label}
                        </td>
                        {ACTION_COLUMNS.map((col) => {
                          const action = col.actionForResource(row.resource);
                          if (!action) {
                            return (
                              <td
                                key={col.key}
                                className="px-3 py-3 text-center text-sm text-slate-400"
                              >
                                -
                              </td>
                            );
                          }
                          const perm = permLookup.get(
                            `${row.resource}:${action}`,
                          );
                          if (!perm) {
                            return (
                              <td
                                key={col.key}
                                className="px-3 py-3 text-center text-sm text-slate-400"
                              >
                                -
                              </td>
                            );
                          }
                          const checked = checkedPermIds.includes(perm.id);
                          const ariaLabel = `${row.label}: ${ACTION_LABEL_UZ[action] ?? action}`;
                          return (
                            <td key={col.key} className="px-3 py-3 text-center">
                              <input
                                type="checkbox"
                                aria-label={ariaLabel}
                                checked={checked}
                                disabled={!matrixEditable || savingMatrix}
                                onChange={() => togglePerm(perm.id)}
                                className="h-4 w-4 cursor-pointer rounded border-slate-300 text-[#2F55D4] disabled:cursor-not-allowed"
                              />
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </section>
      </div>

      {/* Role Create/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRole ? "Rolni tahrirlash" : "Yangi rol"}
        disableClose={roleSubmitting}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={roleSubmitting}
            >
              Bekor qilish
            </Button>
            <Button type="submit" form="role-form" disabled={roleSubmitting}>
              {roleSubmitting ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
          </>
        }
      >
        <form
          id="role-form"
          onSubmit={(e) => void handleSubmitRole(e)}
          className="space-y-4"
        >
          <FormField label="Nomi" htmlFor="role-title" required>
            <Input
              id="role-title"
              value={roleForm.title}
              onChange={(e) =>
                setRoleForm({ ...roleForm, title: e.target.value })
              }
              maxLength={128}
              required
            />
          </FormField>

          <FormField label="Tavsif" htmlFor="role-desc">
            <Textarea
              id="role-desc"
              value={roleForm.description}
              onChange={(e) =>
                setRoleForm({ ...roleForm, description: e.target.value })
              }
            />
          </FormField>

          {roleFormError && (
            <div
              role="alert"
              className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B91C1C]"
            >
              {roleFormError}
            </div>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingRole)}
        onClose={() => setDeletingRole(null)}
        onConfirm={() => void handleDeleteRole()}
        title="Rolni o'chirish"
        message={`"${deletingRole?.title ?? ""}" rolini o'chirishni tasdiqlaysizmi?`}
        loading={deleteLoading}
        error={deleteError}
      />

      <ConfirmDialog
        open={pendingRoleId !== null}
        onClose={() => setPendingRoleId(null)}
        onConfirm={() => {
          if (pendingRoleId !== null) {
            setSelectedRoleId(pendingRoleId);
            setPendingRoleId(null);
          }
        }}
        variant="primary"
        confirmLabel="Baribir o'tish"
        title="Saqlanmagan o'zgarishlar"
        message="Joriy rolda saqlanmagan ruxsat o'zgarishlari bor. Ularni bekor qilib boshqa rolga o'tasizmi?"
      />
    </div>
  );
}
