import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import { extractApiErrorMessage } from "../api/client";
import { rolesApi, usersApi } from "../api/endpoints";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { DataTable, type TableColumn } from "../components/ui/DataTable";
import { FormField, Input, Select } from "../components/ui/FormField";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { Pagination } from "../components/ui/Pagination";
import { useAuth } from "../context/auth-context";
import { useToast } from "../context/toast-context";
import type { Gender, PaginationMeta, RoleItem, UserItem } from "../types/api";

interface UserFormState {
  firstName: string;
  lastName: string;
  username: string;
  phoneNumber: string;
  birthDate: string;
  gender: Gender;
  password: string;
  roleIds: number[];
}

const emptyForm: UserFormState = {
  firstName: "",
  lastName: "",
  username: "",
  phoneNumber: "",
  birthDate: "",
  gender: "male",
  password: "",
  roleIds: [],
};

function toDateInputValue(iso: string): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

export default function UsersPage() {
  const { user: currentUser, can } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const canCreate = can("user:create");
  const canUpdate = can("user:update");
  const canDelete = can("user:delete");
  const canAssignRoles = can("user:assign-roles");
  const canReadRoles = can("role:get-all");

  const searchParam = searchParams.get("search") ?? "";
  const roleParam = searchParams.get("roleId") ?? "";
  const pageParam = Math.max(1, Number(searchParams.get("page")) || 1);
  const limitParam = Math.min(
    100,
    Math.max(1, Number(searchParams.get("limit")) || 10),
  );

  const [searchInput, setSearchInput] = useState(searchParam);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [items, setItems] = useState<UserItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    total: 0,
    page: pageParam,
    limit: limitParam,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Create/Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UserItem | null>(null);
  const [form, setForm] = useState<UserFormState>(emptyForm);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Assign roles modal
  const [roleModalUser, setRoleModalUser] = useState<UserItem | null>(null);
  const [selectedRoleIds, setSelectedRoleIds] = useState<number[]>([]);
  const [roleModalError, setRoleModalError] = useState("");
  const [roleSubmitting, setRoleSubmitting] = useState(false);

  // Delete confirm
  const [deleting, setDeleting] = useState<UserItem | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    setSearchInput(searchParam);
  }, [searchParam]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchInput === searchParam) return;
      const next = new URLSearchParams(searchParams);
      if (searchInput.trim()) next.set("search", searchInput.trim());
      else next.delete("search");
      next.set("page", "1");
      setSearchParams(next, { replace: true });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, searchParam, searchParams, setSearchParams]);

  useEffect(() => {
    if (!canReadRoles) return;
    const controller = new AbortController();
    rolesApi
      .getAll(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setRoles(data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [canReadRoles]);

  const loadUsers = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError("");
      try {
        const res = await usersApi.getAll(
          {
            search: searchParam || undefined,
            roleId: roleParam ? Number(roleParam) : undefined,
            page: pageParam,
            limit: limitParam,
          },
          signal,
        );
        if (signal?.aborted) return;
        setItems(res.items);
        setMeta(res.meta);
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          extractApiErrorMessage(err, "Foydalanuvchilarni yuklab bo'lmadi."),
        );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [searchParam, roleParam, pageParam, limitParam],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadUsers(controller.signal);
    return () => controller.abort();
  }, [loadUsers]);

  function updateQuery(updates: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    setSearchParams(next);
  }

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
    setModalOpen(true);
  }

  function openEdit(item: UserItem) {
    setEditing(item);
    setForm({
      firstName: item.firstName,
      lastName: item.lastName,
      username: item.username,
      phoneNumber: item.phoneNumber,
      birthDate: toDateInputValue(item.birthDate),
      gender: item.gender,
      password: "",
      roleIds: item.roles.map((r) => r.id),
    });
    setFormError("");
    setModalOpen(true);
  }

  function openRolesModal(item: UserItem) {
    setRoleModalUser(item);
    setSelectedRoleIds(item.roles.map((r) => r.id));
    setRoleModalError("");
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const firstName = form.firstName.trim();
    const lastName = form.lastName.trim();
    const username = form.username.trim();
    const phoneNumber = form.phoneNumber.trim();
    const birthDate = form.birthDate;
    const password = form.password;

    if (!firstName || !lastName || !username || !phoneNumber || !birthDate) {
      setFormError("Barcha majburiy maydonlarni to'ldiring.");
      return;
    }

    if (!editing && password.length < 8) {
      setFormError("Parol kamida 8 ta belgidan iborat bo'lishi kerak.");
      return;
    }
    if (editing && password && password.length < 8) {
      setFormError("Yangi parol kamida 8 ta belgidan iborat bo'lishi kerak.");
      return;
    }

    setSubmitting(true);
    setFormError("");

    try {
      if (editing) {
        await usersApi.update(editing.id, {
          firstName,
          lastName,
          username,
          phoneNumber,
          birthDate,
          gender: form.gender,
          ...(password ? { password } : {}),
        });
        toast.success("Foydalanuvchi yangilandi.");
      } else {
        const created = await usersApi.create({
          firstName,
          lastName,
          username,
          phoneNumber,
          birthDate,
          gender: form.gender,
          password,
        });
        if (canAssignRoles && form.roleIds.length > 0) {
          await usersApi.assignRoles(created.id, form.roleIds);
        }
        toast.success("Yangi foydalanuvchi qo'shildi.");
      }
      setModalOpen(false);
      await loadUsers();
    } catch (err) {
      setFormError(extractApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveRoles() {
    if (!roleModalUser) return;
    setRoleSubmitting(true);
    setRoleModalError("");
    try {
      await usersApi.assignRoles(roleModalUser.id, selectedRoleIds);
      toast.success("Foydalanuvchi rollari yangilandi.");
      setRoleModalUser(null);
      await loadUsers();
    } catch (err) {
      setRoleModalError(extractApiErrorMessage(err));
    } finally {
      setRoleSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setDeleteLoading(true);
    setDeleteError("");
    try {
      await usersApi.remove(deleting.id);
      toast.success("Foydalanuvchi o'chirildi.");
      setDeleting(null);
      await loadUsers();
    } catch (err) {
      setDeleteError(extractApiErrorMessage(err));
    } finally {
      setDeleteLoading(false);
    }
  }

  const columns: TableColumn<UserItem>[] = [
    {
      key: "user",
      header: "Foydalanuvchi",
      render: (item) => (
        <div>
          <div className="flex items-center gap-2">
            <span className="font-medium text-[#0F172A]">
              {item.firstName} {item.lastName}
            </span>
            {currentUser?.id === item.id && (
              <Badge variant="indigo">Siz</Badge>
            )}
          </div>
          <p className="text-xs text-[#475569]">@{item.username}</p>
        </div>
      ),
    },
    {
      key: "phone",
      header: "Telefon",
      render: (item) => item.phoneNumber,
    },
    {
      key: "roles",
      header: "Rollar",
      render: (item) =>
        item.roles.length === 0 ? (
          <span className="text-xs text-[#475569]">Rol berilmagan</span>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {item.roles.map((r) => (
              <Badge key={r.id} variant="neutral">
                {r.title}
              </Badge>
            ))}
          </div>
        ),
    },
    {
      key: "actions",
      header: "Amallar",
      className: "text-right",
      render: (item) => {
        const isSelf = currentUser?.id === item.id;
        return (
          <div className="flex flex-wrap justify-end gap-2">
            {canUpdate && (
              <Button variant="secondary" onClick={() => openEdit(item)}>
                Tahrirlash
              </Button>
            )}
            {canAssignRoles && (
              <Button variant="secondary" onClick={() => openRolesModal(item)}>
                Rollar
              </Button>
            )}
            {canDelete && (
              <Button
                variant="ghost"
                disabled={isSelf}
                title={isSelf ? "O'zingizni o'chira olmaysiz" : undefined}
                className="text-[#B91C1C] hover:bg-red-50 hover:text-[#B91C1C]"
                onClick={() => {
                  setDeleteError("");
                  setDeleting(item);
                }}
              >
                O'chirish
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="Foydalanuvchilar"
        description="Tizim foydalanuvchilari va ularning rollarini boshqarish."
        primaryAction={{
          label: "Yaratish",
          onClick: openCreate,
          visible: canCreate,
        }}
      />

      <div className="mb-5 grid grid-cols-1 gap-4 rounded-xl border border-[#E2E8F0] bg-white p-4 sm:grid-cols-2">
        <FormField label="Qidirish" htmlFor="users-search">
          <Input
            id="users-search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Ism, login yoki telefon..."
          />
        </FormField>

        <FormField label="Rol bo'yicha filter" htmlFor="users-role-filter">
          <Select
            id="users-role-filter"
            value={roleParam}
            onChange={(e) =>
              updateQuery({ roleId: e.target.value, page: "1" })
            }
          >
            <option value="">Barcha rollar</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <DataTable
        columns={columns}
        data={items}
        rowKey={(u) => u.id}
        loading={loading}
        error={error}
        onRetry={() => void loadUsers()}
        emptyTitle="Foydalanuvchilar topilmadi"
        emptyDescription="Filterlarga mos foydalanuvchi mavjud emas."
      />

      {!loading && !error && meta.total > 0 && (
        <Pagination
          page={meta.page}
          totalPages={meta.totalPages}
          total={meta.total}
          limit={meta.limit}
          onPageChange={(nextPage) => updateQuery({ page: String(nextPage) })}
          onLimitChange={(nextLimit) =>
            updateQuery({ limit: String(nextLimit), page: "1" })
          }
        />
      )}

      {/* Create/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editing ? "Foydalanuvchini tahrirlash" : "Yangi foydalanuvchi"
        }
        size="lg"
        disableClose={submitting}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={submitting}
            >
              Bekor qilish
            </Button>
            <Button type="submit" form="user-form" disabled={submitting}>
              {submitting ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
          </>
        }
      >
        <form
          id="user-form"
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Ism" htmlFor="u-first" required>
              <Input
                id="u-first"
                value={form.firstName}
                onChange={(e) =>
                  setForm({ ...form, firstName: e.target.value })
                }
                maxLength={32}
                required
              />
            </FormField>

            <FormField label="Familiya" htmlFor="u-last" required>
              <Input
                id="u-last"
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                maxLength={32}
                required
              />
            </FormField>

            <FormField label="Login" htmlFor="u-username" required>
              <Input
                id="u-username"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                minLength={3}
                maxLength={64}
                required
              />
            </FormField>

            <FormField label="Telefon" htmlFor="u-phone" required>
              <Input
                id="u-phone"
                value={form.phoneNumber}
                onChange={(e) =>
                  setForm({ ...form, phoneNumber: e.target.value })
                }
                minLength={5}
                maxLength={32}
                placeholder="+998901234567"
                required
              />
            </FormField>

            <FormField label="Tug'ilgan sana" htmlFor="u-birth" required>
              <Input
                id="u-birth"
                type="date"
                value={form.birthDate}
                onChange={(e) =>
                  setForm({ ...form, birthDate: e.target.value })
                }
                required
              />
            </FormField>

            <FormField label="Jinsi" htmlFor="u-gender" required>
              <Select
                id="u-gender"
                value={form.gender}
                onChange={(e) =>
                  setForm({ ...form, gender: e.target.value as Gender })
                }
              >
                <option value="male">Erkak</option>
                <option value="female">Ayol</option>
              </Select>
            </FormField>
          </div>

          <FormField
            label={editing ? "Yangi parol (ixtiyoriy)" : "Parol"}
            htmlFor="u-password"
            helpText={
              editing
                ? "Bo'sh qoldirilsa parol o'zgarmaydi."
                : "Kamida 8 belgi."
            }
            required={!editing}
          >
            <Input
              id="u-password"
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              maxLength={64}
              required={!editing}
            />
          </FormField>

          {!editing && canAssignRoles && roles.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-medium text-[#0F172A]">Rollar</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {roles.map((r) => (
                  <label
                    key={r.id}
                    className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-[10px] border border-[#E2E8F0] px-3 py-2"
                  >
                    <input
                      type="checkbox"
                      checked={form.roleIds.includes(r.id)}
                      onChange={() =>
                        setForm((prev) => ({
                          ...prev,
                          roleIds: prev.roleIds.includes(r.id)
                            ? prev.roleIds.filter((id) => id !== r.id)
                            : [...prev.roleIds, r.id],
                        }))
                      }
                      className="h-4 w-4 rounded border-slate-300 text-[#2F55D4]"
                    />
                    <span className="text-sm text-[#0F172A]">{r.title}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B91C1C]"
            >
              {formError}
            </div>
          )}
        </form>
      </Modal>

      {/* Assign Roles Modal */}
      <Modal
        open={Boolean(roleModalUser)}
        onClose={() => setRoleModalUser(null)}
        title={`Rollarni biriktirish: ${roleModalUser?.username ?? ""}`}
        disableClose={roleSubmitting}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setRoleModalUser(null)}
              disabled={roleSubmitting}
            >
              Bekor qilish
            </Button>
            <Button
              onClick={() => void handleSaveRoles()}
              disabled={roleSubmitting}
            >
              {roleSubmitting ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {roles.length === 0 ? (
            <p className="text-sm text-[#475569]">Rollar ro'yxati topilmadi.</p>
          ) : (
            <div className="space-y-2">
              {roles.map((r) => (
                <label
                  key={r.id}
                  className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[10px] border border-[#E2E8F0] px-3.5 py-2 hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={selectedRoleIds.includes(r.id)}
                    onChange={() =>
                      setSelectedRoleIds((prev) =>
                        prev.includes(r.id)
                          ? prev.filter((id) => id !== r.id)
                          : [...prev, r.id],
                      )
                    }
                    className="h-4 w-4 rounded border-slate-300 text-[#2F55D4]"
                  />
                  <div>
                    <p className="text-sm font-medium text-[#0F172A]">
                      {r.title}
                    </p>
                    {r.description && (
                      <p className="text-xs text-[#475569]">{r.description}</p>
                    )}
                  </div>
                </label>
              ))}
            </div>
          )}

          {roleModalError && (
            <div
              role="alert"
              className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B91C1C]"
            >
              {roleModalError}
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => void handleDelete()}
        title="Foydalanuvchini o'chirish"
        message={`"${deleting?.username ?? ""}" foydalanuvchisini o'chirishni tasdiqlaysizmi?`}
        loading={deleteLoading}
        error={deleteError}
      />
    </div>
  );
}
