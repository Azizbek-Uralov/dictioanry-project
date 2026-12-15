import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import { extractApiErrorMessage } from "../api/client";
import {
  getLanguagesWithFallback,
  pronunciationCategoriesApi,
} from "../api/endpoints";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { DataTable, type TableColumn } from "../components/ui/DataTable";
import { FormField, Input, Select, Textarea } from "../components/ui/FormField";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { useAuth } from "../context/auth-context";
import { useToast } from "../context/toast-context";
import { ImportModal } from "../features/import/ImportModal";
import type { LanguageItem, PronunciationCategoryItem } from "../types/api";

interface FormState {
  languageId: string;
  title: string;
  description: string;
  position: string;
}

const emptyForm: FormState = {
  languageId: "",
  title: "",
  description: "",
  position: "1",
};

export default function PronunciationCategoriesPage() {
  const { can } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const canCreate = can("pronunciation-category:create");
  const canUpdate = can("pronunciation-category:update");
  const canDelete = can("pronunciation-category:delete");

  const languageFilterParam = searchParams.get("languageId") ?? "";
  const parsedLanguageId = languageFilterParam
    ? Number(languageFilterParam)
    : undefined;
  const activeLanguageId =
    parsedLanguageId && Number.isInteger(parsedLanguageId)
      ? parsedLanguageId
      : undefined;

  const [languages, setLanguages] = useState<LanguageItem[]>([]);
  const [items, setItems] = useState<PronunciationCategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PronunciationCategoryItem | null>(
    null,
  );
  const [form, setForm] = useState<FormState>(emptyForm);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [deleting, setDeleting] = useState<PronunciationCategoryItem | null>(
    null,
  );
  const [deleteError, setDeleteError] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [importOpen, setImportOpen] = useState(false);

  const languageMap = useMemo(
    () => new Map(languages.map((l) => [l.id, l])),
    [languages],
  );

  useEffect(() => {
    const controller = new AbortController();
    getLanguagesWithFallback(controller.signal)
      .then((res) => setLanguages(res.items))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError("");
      try {
        const data = await pronunciationCategoriesApi.getAll(
          activeLanguageId ? { languageId: activeLanguageId } : undefined,
          signal,
        );
        if (!signal?.aborted) setItems(data);
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          extractApiErrorMessage(
            err,
            "Talaffuz kategoriyalarini yuklab bo'lmadi.",
          ),
        );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [activeLanguageId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  function handleLanguageFilterChange(val: string) {
    const next = new URLSearchParams(searchParams);
    if (val) next.set("languageId", val);
    else next.delete("languageId");
    setSearchParams(next);
  }

  function openCreate() {
    setEditing(null);
    setForm({
      ...emptyForm,
      languageId: activeLanguageId
        ? String(activeLanguageId)
        : languages[0]
          ? String(languages[0].id)
          : "",
    });
    setFormError("");
    setModalOpen(true);
  }

  function openEdit(item: PronunciationCategoryItem) {
    setEditing(item);
    setForm({
      languageId: String(item.languageId),
      title: item.title,
      description: item.description ?? "",
      position: String(item.position ?? 1),
    });
    setFormError("");
    setModalOpen(true);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const languageId = Number(form.languageId);
    const title = form.title.trim();
    const description = form.description.trim();
    const position = form.position.trim() ? Number(form.position) : undefined;

    if (!languageId || !title) {
      setFormError("Til va kategoriya nomi majburiy.");
      return;
    }

    setSubmitting(true);
    setFormError("");

    try {
      const payload = {
        languageId,
        title,
        ...(description ? { description } : {}),
        ...(position !== undefined ? { position } : {}),
      };
      if (editing) {
        await pronunciationCategoriesApi.update(editing.id, payload);
        toast.success("Talaffuz kategoriyasi yangilandi.");
      } else {
        await pronunciationCategoriesApi.create(payload);
        toast.success("Talaffuz kategoriyasi qo'shildi.");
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
      await pronunciationCategoriesApi.remove(deleting.id);
      toast.success("Talaffuz kategoriyasi o'chirildi.");
      setDeleting(null);
      await loadData();
    } catch (err) {
      setDeleteError(extractApiErrorMessage(err));
    } finally {
      setDeleteLoading(false);
    }
  }

  const columns: TableColumn<PronunciationCategoryItem>[] = [
    {
      key: "title",
      header: "Nomi",
      render: (item) => (
        <div>
          <p className="font-medium text-[#0F172A]">{item.title}</p>
          {!activeLanguageId && (
            <p className="text-xs text-[#475569]">
              {languageMap.get(item.languageId)?.title ?? `Til #${item.languageId}`}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "description",
      header: "Tavsif",
      render: (item) => (
        <span className="text-[#475569]">{item.description || "-"}</span>
      ),
    },
    {
      key: "position",
      header: "Tartib",
      render: (item) => item.position,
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
        title="Talaffuz kategoriyalari"
        description="Tillar bo'yicha talaffuz turlari (masalan: IPA, British, American)."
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

      <div className="mb-5 flex flex-wrap items-end gap-4 rounded-xl border border-[#E2E8F0] bg-white p-4">
        <div className="w-full sm:w-64">
          <FormField
            label="Til bo'yicha filter"
            htmlFor="proncat-lang-filter"
          >
            <Select
              id="proncat-lang-filter"
              value={languageFilterParam}
              onChange={(e) => handleLanguageFilterChange(e.target.value)}
            >
              <option value="">Barcha tillar</option>
              {languages.map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.title} ({lang.shortCode})
                </option>
              ))}
            </Select>
          </FormField>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={items}
        rowKey={(item) => item.id}
        loading={loading}
        error={error}
        onRetry={() => void loadData()}
        emptyTitle="Talaffuz kategoriyalari topilmadi"
        emptyDescription="Tanlangan til uchun talaffuz kategoriyasi mavjud emas."
        emptyActionLabel={canCreate ? "Yaratish" : undefined}
        onEmptyAction={canCreate ? openCreate : undefined}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editing
            ? "Talaffuz kategoriyasini tahrirlash"
            : "Yangi talaffuz kategoriyasi"
        }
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
            <Button type="submit" form="proncat-form" disabled={submitting}>
              {submitting ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
          </>
        }
      >
        <form
          id="proncat-form"
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-4"
        >
          <FormField label="Til" htmlFor="proncat-lang" required>
            <Select
              id="proncat-lang"
              value={form.languageId}
              onChange={(e) => setForm({ ...form, languageId: e.target.value })}
              required
            >
              <option value="">Tilni tanlang</option>
              {languages.map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.title} ({lang.shortCode})
                </option>
              ))}
            </Select>
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Nomi" htmlFor="proncat-title" required>
              <Input
                id="proncat-title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                maxLength={128}
                placeholder="Masalan: IPA"
                required
              />
            </FormField>

            <FormField label="Tartib" htmlFor="proncat-pos">
              <Input
                id="proncat-pos"
                type="number"
                min={1}
                value={form.position}
                onChange={(e) => setForm({ ...form, position: e.target.value })}
              />
            </FormField>
          </div>

          <FormField label="Tavsif" htmlFor="proncat-desc">
            <Textarea
              id="proncat-desc"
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
        title="Talaffuz kategoriyasini o'chirish"
        message={`"${deleting?.title ?? ""}" kategoriyasini o'chirishni tasdiqlaysizmi?`}
        loading={deleteLoading}
        error={deleteError}
      />

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        scope="pronunciationCategories"
        onSuccess={() => void loadData()}
      />
    </div>
  );
}
