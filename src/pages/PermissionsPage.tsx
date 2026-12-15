import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import { extractApiErrorMessage } from "../api/client";
import { permissionsApi } from "../api/endpoints";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { DataTable, type TableColumn } from "../components/ui/DataTable";
import { FormField, Input, Select, Textarea } from "../components/ui/FormField";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { useAuth } from "../context/auth-context";
import { useToast } from "../context/toast-context";
import type { PermissionItem } from "../types/api";

interface PermFormState {
  resource: string;
  action: string;
  description: string;
}

const emptyForm: PermFormState = {
  resource: "",
  action: "",
  description: "",
};

export default function PermissionsPage() {
  const { can } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const canCreate = can("permission:create");
  const canUpdate = can("permission:update");
  const canDelete = can("permission:delete");

  const resourceFilter = searchParams.get("resource") ?? "";

  const [items, setItems] = useState<PermissionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PermissionItem | null>(null);
  const [form, setForm] = useState<PermFormState>(emptyForm);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [deleting, setDeleting] = useState<PermissionItem | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadData = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const data = await permissionsApi.getAll(signal);
      if (!signal?.aborted) setItems(data);
    } catch (err) {
      if (signal?.aborted) return;
      setError(extractApiErrorMessage(err, "Ruxsatlarni yuklab bo'lmadi."));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const resources = useMemo(
    () => Array.from(new Set(items.map((p) => p.resource))).sort(),
    [items],
  );

  const filteredItems = useMemo(() => {
    if (!resourceFilter) return items;
    return items.filter((p) => p.resource === resourceFilter);
  }, [items, resourceFilter]);

  function handleResourceFilterChange(val: string) {
    const next = new URLSearchParams(searchParams);
    if (val) next.set("resource", val);
    else next.delete("resource");
    setSearchParams(next);
  }

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
    setModalOpen(true);
  }

  function openEdit(item: PermissionItem) {
    setEditing(item);
    setForm({
      resource: item.resource,
      action: item.action,
      description: item.description ?? "",
    });
    setFormError("");
    setModalOpen(true);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const resource = form.resource.trim();
    const action = form.action.trim();
    const description = form.description.trim();

    if (!resource || !action) {
      setFormError("Resurs va amal maydonlari majburiy.");
      return;
    }

    setSubmitting(true);
    setFormError("");
    try {
      const payload = {
        resource,
        action,
        ...(description ? { description } : {}),
      };
      if (editing) {
        await permissionsApi.update(editing.id, payload);
        toast.success("Ruxsat yangilandi.");
      } else {
        await permissionsApi.create(payload);
        toast.success("Yangi ruxsat qo'shildi.");
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(extractApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setDeleteLoading(true);
    setDeleteError("");
    try {
      await permissionsApi.remove(deleting.id);
      toast.success("Ruxsat o'chirildi.");
      setDeleting(null);
      await loadData();
    } catch (err) {
      setDeleteError(extractApiErrorMessage(err));
    } finally {
      setDeleteLoading(false);
    }
  }

  const columns: TableColumn<PermissionItem>[] = [
    {
      key: "resource",
      header: "Resurs",
      render: (item) => <span className="font-medium">{item.resource}</span>,
    },
    {
      key: "action",
      header: "Amal",
      render: (item) => item.action,
    },
    {
      key: "code",
      header: "Ruxsat nomi",
      render: (item) => (
        <Badge variant="indigo">
          {item.resource}:{item.action}
        </Badge>
      ),
    },
    {
      key: "description",
      header: "Tavsif",
      render: (item) => (
        <span className="text-[#475569]">{item.description || "-"}</span>
      ),
    },
  ];

  if (canUpdate || canDelete) {
    columns.push({
      key: "actions",
      header: "Amallar",
      className: "text-right",
      render: (item) => (
        <div className="flex justify-end gap-2">
          {canUpdate && (
            <Button variant="secondary" onClick={() => openEdit(item)}>
              Tahrirlash
            </Button>
          )}
          {canDelete && (
            <Button
              variant="ghost"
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
      ),
    });
  }

  return (
    <div>
      <PageHeader
        title="Ruxsatlar"
        description="Tizimdagi ruxsat kalitlari (resurs:amal)."
        primaryAction={{
          label: "Yaratish",
          onClick: openCreate,
          visible: canCreate,
        }}
      />

      <div className="mb-5 flex flex-wrap items-end gap-4 rounded-xl border border-[#E2E8F0] bg-white p-4">
        <div className="w-full sm:w-64">
          <FormField
            label="Resurs bo'yicha filter"
            htmlFor="perm-res-filter"
          >
            <Select
              id="perm-res-filter"
              value={resourceFilter}
              onChange={(e) => handleResourceFilterChange(e.target.value)}
            >
              <option value="">Barcha resurslar</option>
              {resources.map((res) => (
                <option key={res} value={res}>
                  {res}
                </option>
              ))}
            </Select>
          </FormField>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredItems}
        rowKey={(p) => p.id}
        loading={loading}
        error={error}
        onRetry={() => void loadData()}
        emptyTitle="Ruxsatlar topilmadi"
        emptyDescription="Tanlangan resurs bo'yicha ruxsatlar mavjud emas."
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Ruxsatni tahrirlash" : "Yangi ruxsat"}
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
            <Button type="submit" form="perm-form" disabled={submitting}>
              {submitting ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
          </>
        }
      >
        <form
          id="perm-form"
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-4"
        >
          <FormField label="Resurs" htmlFor="perm-resource" required>
            <Input
              id="perm-resource"
              value={form.resource}
              onChange={(e) => setForm({ ...form, resource: e.target.value })}
              maxLength={32}
              placeholder="Masalan: word"
              required
            />
          </FormField>

          <FormField
            label="Amal"
            htmlFor="perm-action"
            helpText="Ruxsat nomi: resurs:amal, masalan word:create."
            required
          >
            <Input
              id="perm-action"
              value={form.action}
              onChange={(e) => setForm({ ...form, action: e.target.value })}
              maxLength={32}
              placeholder="Masalan: create"
              required
            />
          </FormField>

          <FormField label="Tavsif" htmlFor="perm-desc">
            <Textarea
              id="perm-desc"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </FormField>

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

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => void handleDelete()}
        title="Ruxsatni o'chirish"
        message={`"${deleting?.resource ?? ""}:${deleting?.action ?? ""}" ruxsatini o'chirishni tasdiqlaysizmi?`}
        loading={deleteLoading}
        error={deleteError}
      />
    </div>
  );
}
