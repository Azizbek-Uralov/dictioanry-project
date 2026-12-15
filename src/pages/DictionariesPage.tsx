import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { extractApiErrorMessage, getApiErrorStatus } from "../api/client";
import { dictionariesApi, getLanguagesWithFallback } from "../api/endpoints";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { DataTable, type TableColumn } from "../components/ui/DataTable";
import { FormField, Input, Select, Textarea } from "../components/ui/FormField";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { useAuth } from "../context/auth-context";
import { useToast } from "../context/toast-context";
import { ImportModal } from "../features/import/ImportModal";
import type { DictionaryItem, LanguageItem } from "../types/api";

interface DictionaryFormState {
  title: string;
  description: string;
  sourceLanguageId: string;
  targetLanguageId: string;
  isActive: boolean;
}

const emptyForm: DictionaryFormState = {
  title: "",
  description: "",
  sourceLanguageId: "",
  targetLanguageId: "",
  isActive: true,
};

export default function DictionariesPage() {
  const { can } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const canCreate = can("dictionary:create");
  const canUpdate = can("dictionary:update");
  const canDelete = can("dictionary:delete");
  const canReadWords = can("word:get-all");

  const searchParam = searchParams.get("search") ?? "";
  const sourceParam = searchParams.get("sourceLanguageId") ?? "";
  const targetParam = searchParams.get("targetLanguageId") ?? "";
  const activeParam = searchParams.get("isActive") ?? "";

  const [searchInput, setSearchInput] = useState(searchParam);
  const [languages, setLanguages] = useState<LanguageItem[]>([]);
  const [items, setItems] = useState<DictionaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DictionaryItem | null>(null);
  const [form, setForm] = useState<DictionaryFormState>(emptyForm);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [recountingId, setRecountingId] = useState<number | null>(null);

  const [deleting, setDeleting] = useState<DictionaryItem | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [needsForceDelete, setNeedsForceDelete] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    setSearchInput(searchParam);
  }, [searchParam]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchInput === searchParam) return;
      const next = new URLSearchParams(searchParams);
      if (searchInput.trim()) next.set("search", searchInput.trim());
      else next.delete("search");
      setSearchParams(next, { replace: true });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, searchParam, searchParams, setSearchParams]);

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
        const params: {
          search?: string;
          sourceLanguageId?: number;
          targetLanguageId?: number;
          isActive?: boolean;
        } = {};
        if (searchParam) params.search = searchParam;
        if (sourceParam && Number(sourceParam)) {
          params.sourceLanguageId = Number(sourceParam);
        }
        if (targetParam && Number(targetParam)) {
          params.targetLanguageId = Number(targetParam);
        }
        if (activeParam === "true") params.isActive = true;
        if (activeParam === "false") params.isActive = false;

        const data = await dictionariesApi.getAll(params, signal);
        if (!signal?.aborted) setItems(data);
      } catch (err) {
        if (signal?.aborted) return;
        setError(extractApiErrorMessage(err, "Lug'atlarni yuklab bo'lmadi."));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [searchParam, sourceParam, targetParam, activeParam],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const openCreate = useCallback(() => {
    setEditing(null);
    setForm({
      ...emptyForm,
      sourceLanguageId: languages[0] ? String(languages[0].id) : "",
      targetLanguageId: languages[1] ? String(languages[1].id) : "",
    });
    setFormError("");
    setModalOpen(true);
  }, [languages]);

  useEffect(() => {
    if (searchParams.get("create") === "1" && canCreate) {
      openCreate();
      const next = new URLSearchParams(searchParams);
      next.delete("create");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, canCreate, openCreate, setSearchParams]);

  function updateFilter(key: string, value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next);
  }

  function openEdit(item: DictionaryItem) {
    setEditing(item);
    setForm({
      title: item.title,
      description: item.description ?? "",
      sourceLanguageId: String(item.sourceLanguageId),
      targetLanguageId: String(item.targetLanguageId),
      isActive: item.isActive,
    });
    setFormError("");
    setModalOpen(true);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const title = form.title.trim();
    const description = form.description.trim();
    const sourceLanguageId = Number(form.sourceLanguageId);
    const targetLanguageId = Number(form.targetLanguageId);

    if (!title || !sourceLanguageId || !targetLanguageId) {
      setFormError("Lug'at nomi, manba va maqsad til majburiy.");
      return;
    }

    if (sourceLanguageId === targetLanguageId) {
      setFormError("Manba va maqsad til bir xil bo'lmasligi kerak.");
      return;
    }

    setSubmitting(true);
    setFormError("");

    try {
      if (editing) {
        // Backend DictionaryService.update() bugi sababli har ikkala til ID sini ham yuboramiz.
        await dictionariesApi.update(editing.id, {
          title,
          ...(description ? { description } : {}),
          sourceLanguageId,
          targetLanguageId,
          isActive: form.isActive,
        });
        toast.success("Lug'at yangilandi.");
      } else {
        await dictionariesApi.create({
          title,
          ...(description ? { description } : {}),
          sourceLanguageId,
          targetLanguageId,
          isActive: form.isActive,
        });
        toast.success("Yangi lug'at qo'shildi.");
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(extractApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRecount(dict: DictionaryItem) {
    setRecountingId(dict.id);
    try {
      await dictionariesApi.recount(dict.id);
      toast.success("So'zlar soni qayta hisoblandi.");
      await loadData();
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    } finally {
      setRecountingId(null);
    }
  }

  async function handleDelete(force = false) {
    if (!deleting) return;
    setDeleteLoading(true);
    setDeleteError("");
    try {
      await dictionariesApi.remove(deleting.id, force);
      toast.success("Lug'at o'chirildi.");
      setDeleting(null);
      setNeedsForceDelete(false);
      await loadData();
    } catch (err) {
      const status = getApiErrorStatus(err);
      const message = extractApiErrorMessage(err);
      setDeleteError(message);
      if (status === 400 && !force && message.includes("force=true")) {
        setNeedsForceDelete(true);
      }
    } finally {
      setDeleteLoading(false);
    }
  }

  const columns: TableColumn<DictionaryItem>[] = [
    {
      key: "title",
      header: "Lug'at",
      render: (dict) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{dict.title}</p>
          {dict.description && (
            <p className="mt-0.5 text-xs text-[#475569]">{dict.description}</p>
          )}
        </div>
      ),
    },
    {
      key: "languages",
      header: "Tillar",
      render: (dict) => (
        <span className="whitespace-nowrap text-sm text-[#0F172A]">
          {dict.sourceLanguage?.title ?? "-"} → {dict.targetLanguage?.title ?? "-"}
        </span>
      ),
    },
    {
      key: "wordCount",
      header: "So'zlar soni",
      render: (dict) => (
        <span className="font-medium text-[#0F172A]">{dict.wordCount}</span>
      ),
    },
    {
      key: "status",
      header: "Holati",
      render: (dict) => (
        <Badge variant={dict.isActive ? "green" : "neutral"}>
          {dict.isActive ? "Faol" : "Nofaol"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Amallar",
      className: "text-right",
      render: (dict) => (
        <div className="flex flex-wrap justify-end gap-2">
          {canReadWords && (
            <Link
              to={`/words?dictionaryId=${dict.id}`}
              className="inline-flex min-h-11 items-center justify-center rounded-[10px] border border-[#CBD5E1] bg-white px-3.5 text-sm font-medium text-[#0F172A] transition hover:bg-slate-50"
            >
              Ko'rish
            </Link>
          )}
          {canUpdate && (
            <>
              <Button variant="secondary" onClick={() => openEdit(dict)}>
                Tahrirlash
              </Button>
              <Button
                variant="secondary"
                disabled={recountingId === dict.id}
                onClick={() => void handleRecount(dict)}
              >
                {recountingId === dict.id
                  ? "Hisoblanmoqda..."
                  : "Qayta hisoblash"}
              </Button>
            </>
          )}
          {canDelete && (
            <Button
              variant="ghost"
              className="text-[#B91C1C] hover:bg-red-50 hover:text-[#B91C1C]"
              onClick={() => {
                setDeleteError("");
                setNeedsForceDelete(false);
                setDeleting(dict);
              }}
            >
              O'chirish
            </Button>
          )}
        </div>
      ),
    },
  ];

  const languagesLocked = Boolean(editing && editing.wordCount > 0);

  return (
    <div>
      <PageHeader
        title="Lug'atlar"
        description="Manba va maqsad tillar o'rtasidagi lug'atlarni boshqarish."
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

      <div className="mb-5 grid grid-cols-1 gap-4 rounded-xl border border-[#E2E8F0] bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <FormField label="Qidiruv" htmlFor="dict-search">
          <Input
            id="dict-search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Lug'at nomi..."
          />
        </FormField>

        <FormField label="Manba til" htmlFor="dict-source-filter">
          <Select
            id="dict-source-filter"
            value={sourceParam}
            onChange={(e) => updateFilter("sourceLanguageId", e.target.value)}
          >
            <option value="">Barchasi</option>
            {languages.map((lang) => (
              <option key={lang.id} value={lang.id}>
                {lang.title} ({lang.shortCode})
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label="Maqsad til" htmlFor="dict-target-filter">
          <Select
            id="dict-target-filter"
            value={targetParam}
            onChange={(e) => updateFilter("targetLanguageId", e.target.value)}
          >
            <option value="">Barchasi</option>
            {languages.map((lang) => (
              <option key={lang.id} value={lang.id}>
                {lang.title} ({lang.shortCode})
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label="Holati" htmlFor="dict-status-filter">
          <Select
            id="dict-status-filter"
            value={activeParam}
            onChange={(e) => updateFilter("isActive", e.target.value)}
          >
            <option value="">Barchasi</option>
            <option value="true">Faol</option>
            <option value="false">Nofaol</option>
          </Select>
        </FormField>
      </div>

      <DataTable
        columns={columns}
        data={items}
        rowKey={(dict) => dict.id}
        loading={loading}
        error={error}
        onRetry={() => void loadData()}
        emptyTitle="Lug'atlar topilmadi"
        emptyDescription="Tanlangan filterlar bo'yicha lug'at mavjud emas."
        emptyActionLabel={canCreate ? "Yaratish" : undefined}
        onEmptyAction={canCreate ? openCreate : undefined}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Lug'atni tahrirlash" : "Yangi lug'at qo'shish"}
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
            <Button type="submit" form="dictionary-form" disabled={submitting}>
              {submitting ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
          </>
        }
      >
        <form
          id="dictionary-form"
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-4"
        >
          <FormField label="Nomi" htmlFor="dict-title" required>
            <Input
              id="dict-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              maxLength={128}
              placeholder="Masalan: English–Uzbek"
              required
            />
          </FormField>

          <FormField label="Tavsif" htmlFor="dict-desc">
            <Textarea
              id="dict-desc"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Manba til" htmlFor="dict-source" required>
              <Select
                id="dict-source"
                disabled={languagesLocked}
                value={form.sourceLanguageId}
                onChange={(e) =>
                  setForm({ ...form, sourceLanguageId: e.target.value })
                }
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

            <FormField label="Maqsad til" htmlFor="dict-target" required>
              <Select
                id="dict-target"
                disabled={languagesLocked}
                value={form.targetLanguageId}
                onChange={(e) =>
                  setForm({ ...form, targetLanguageId: e.target.value })
                }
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
          </div>

          <p className="text-xs text-[#475569]">
            Manba va maqsad til bir xil bo'lmasligi kerak. So'zlari bor
            lug'atning tillarini keyin o'zgartirib bo'lmaydi.
          </p>

          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] border border-[#E2E8F0] px-3.5 py-2">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) =>
                setForm({ ...form, isActive: e.target.checked })
              }
              className="h-4 w-4 rounded border-slate-300 text-[#2F55D4]"
            />
            <span className="text-sm font-medium text-[#0F172A]">Faol</span>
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
        onClose={() => {
          setDeleting(null);
          setNeedsForceDelete(false);
        }}
        onConfirm={() => void handleDelete(false)}
        secondaryConfirmLabel={
          needsForceDelete ? "Baribir o'chirish" : undefined
        }
        onSecondaryConfirm={
          needsForceDelete ? () => void handleDelete(true) : undefined
        }
        title="Lug'atni o'chirish"
        message={`"${deleting?.title ?? ""}" lug'atini o'chirishni tasdiqlaysizmi?`}
        loading={deleteLoading}
        error={deleteError}
      />

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        scope="dictionaries"
        onSuccess={() => void loadData()}
      />
    </div>
  );
}
