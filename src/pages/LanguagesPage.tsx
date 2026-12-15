import { useCallback, useEffect, useState, type FormEvent } from "react";
import { extractApiErrorMessage } from "../api/client";
import { languagesApi } from "../api/endpoints";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { DataTable, type TableColumn } from "../components/ui/DataTable";
import { FormField, Input } from "../components/ui/FormField";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { useAuth } from "../context/auth-context";
import { useToast } from "../context/toast-context";
import { ImportModal } from "../features/import/ImportModal";
import type { LanguageItem } from "../types/api";

interface LanguageFormState {
  title: string;
  nativeTitle: string;
  shortCode: string;
  isRtl: boolean;
}

const emptyForm: LanguageFormState = {
  title: "",
  nativeTitle: "",
  shortCode: "",
  isRtl: false,
};

export default function LanguagesPage() {
  const { can } = useAuth();
  const toast = useToast();

  const canCreate = can("language:create");
  const canUpdate = can("language:update");
  const canDelete = can("language:delete");

  const [items, setItems] = useState<LanguageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LanguageItem | null>(null);
  const [form, setForm] = useState<LanguageFormState>(emptyForm);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [deleting, setDeleting] = useState<LanguageItem | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [importOpen, setImportOpen] = useState(false);

  const loadData = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const data = await languagesApi.getAll(signal);
      if (!signal?.aborted) setItems(data);
    } catch (err) {
      if (signal?.aborted) return;
      setError(extractApiErrorMessage(err, "Tillarni yuklab bo'lmadi."));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
    setModalOpen(true);
  }

  function openEdit(item: LanguageItem) {
    setEditing(item);
    setForm({
      title: item.title,
      nativeTitle: item.nativeTitle,
      shortCode: item.shortCode,
      isRtl: item.isRtl,
    });
    setFormError("");
    setModalOpen(true);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const title = form.title.trim();
    const nativeTitle = form.nativeTitle.trim();
    const shortCode = form.shortCode.trim().toLowerCase();

    if (!title || !nativeTitle || !shortCode) {
      setFormError("Barcha majburiy maydonlarni to'ldiring.");
      return;
    }

    setSubmitting(true);
    setFormError("");

    try {
      if (editing) {
        await languagesApi.update(editing.id, {
          title,
          nativeTitle,
          shortCode,
          isRtl: form.isRtl,
        });
        toast.success("Til muvaffaqiyatli yangilandi.");
      } else {
        await languagesApi.create({
          title,
          nativeTitle,
          shortCode,
          isRtl: form.isRtl,
        });
        toast.success("Yangi til qo'shildi.");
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
      await languagesApi.remove(deleting.id);
      toast.success("Til o'chirildi.");
      setDeleting(null);
      await loadData();
    } catch (err) {
      setDeleteError(extractApiErrorMessage(err));
    } finally {
      setDeleteLoading(false);
    }
  }

  const columns: TableColumn<LanguageItem>[] = [
    {
      key: "title",
      header: "Nomi",
      render: (item) => <span className="font-medium">{item.title}</span>,
    },
    {
      key: "nativeTitle",
      header: "O'z nomi",
      render: (item) => item.nativeTitle,
    },
    {
      key: "shortCode",
      header: "Kod",
      render: (item) => (
        <code className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-[#0F172A]">
          {item.shortCode}
        </code>
      ),
    },
    {
      key: "direction",
      header: "Yozuv yo'nalishi",
      render: (item) => (
        <Badge variant={item.isRtl ? "amber" : "neutral"}>
          {item.isRtl ? "RTL" : "LTR"}
        </Badge>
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
        title="Tillar"
        description="Lug'at tizimidagi tillar ro'yxati va yozuv yo'nalishlari."
        secondaryAction={{
          label: "Import",
          onClick: () => setImportOpen(true),
          visible: canCreate,
        }}
        primaryAction={{
          label: "Yaratish",
          onClick: openCreate,
          visible: canCreate,
        }}
      />

      <DataTable
        columns={columns}
        data={items}
        rowKey={(item) => item.id}
        loading={loading}
        error={error}
        onRetry={() => void loadData()}
        emptyTitle="Tillar topilmadi"
        emptyDescription="Hozircha birorta til qo'shilmagan."
        emptyActionLabel={canCreate ? "Yaratish" : undefined}
        onEmptyAction={canCreate ? openCreate : undefined}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Tilni tahrirlash" : "Yangi til qo'shish"}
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
            <Button type="submit" form="language-form" disabled={submitting}>
              {submitting ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
          </>
        }
      >
        <form
          id="language-form"
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-4"
        >
          <FormField label="Nomi" htmlFor="lang-title" required>
            <Input
              id="lang-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              maxLength={64}
              placeholder="Masalan: Uzbek"
              required
            />
          </FormField>

          <FormField label="O'z nomi" htmlFor="lang-native" required>
            <Input
              id="lang-native"
              value={form.nativeTitle}
              onChange={(e) => setForm({ ...form, nativeTitle: e.target.value })}
              maxLength={64}
              placeholder="Masalan: O'zbek"
              required
            />
          </FormField>

          <FormField
            label="Til kodi"
            htmlFor="lang-code"
            helpText="Kichik harfda saqlanadi, masalan: uz, en."
            required
          >
            <Input
              id="lang-code"
              value={form.shortCode}
              onChange={(e) => setForm({ ...form, shortCode: e.target.value })}
              maxLength={8}
              placeholder="uz"
              required
            />
          </FormField>

          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] border border-[#E2E8F0] px-3.5 py-2">
            <input
              type="checkbox"
              checked={form.isRtl}
              onChange={(e) => setForm({ ...form, isRtl: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-[#2F55D4]"
            />
            <span className="text-sm font-medium text-[#0F172A]">
              O'ngdan chapga yoziladi (RTL)
            </span>
          </label>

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
        title="Tilni o'chirish"
        message={`"${deleting?.title ?? ""}" tilini o'chirishni tasdiqlaysizmi?`}
        loading={deleteLoading}
        error={deleteError}
      />

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        scope="languages"
        onSuccess={() => void loadData()}
      />
    </div>
  );
}
