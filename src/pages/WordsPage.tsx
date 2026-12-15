import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { extractApiErrorMessage } from "../api/client";
import { dictionariesApi, partsOfSpeechApi, wordsApi } from "../api/endpoints";
import { Badge, getPosBadgeVariant } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { DataTable, type TableColumn } from "../components/ui/DataTable";
import { FormField, Input, Select } from "../components/ui/FormField";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { Pagination } from "../components/ui/Pagination";
import { useAuth } from "../context/auth-context";
import { useToast } from "../context/toast-context";
import { ImportModal } from "../features/import/ImportModal";
import type {
  DictionaryItem,
  PaginationMeta,
  PartOfSpeechItem,
  WordListItem,
} from "../types/api";

interface WordFormState {
  dictionaryId: string;
  partOfSpeechId: string;
  value: string;
}

const emptyForm: WordFormState = {
  dictionaryId: "",
  partOfSpeechId: "",
  value: "",
};

export default function WordsPage() {
  const { can } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const canCreate = can("word:create");
  const canUpdate = can("word:update");
  const canDelete = can("word:delete");

  const searchParam = searchParams.get("search") ?? "";
  const dictParam = searchParams.get("dictionaryId") ?? "";
  const posParam = searchParams.get("partOfSpeechId") ?? "";
  const pageParam = Math.max(1, Number(searchParams.get("page")) || 1);
  const limitParam = Math.min(
    100,
    Math.max(1, Number(searchParams.get("limit")) || 10),
  );

  const [searchInput, setSearchInput] = useState(searchParam);
  const [dictionaries, setDictionaries] = useState<DictionaryItem[]>([]);
  const [allPartsOfSpeech, setAllPartsOfSpeech] = useState<PartOfSpeechItem[]>(
    [],
  );

  const [items, setItems] = useState<WordListItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    total: 0,
    page: pageParam,
    limit: limitParam,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WordListItem | null>(null);
  const [form, setForm] = useState<WordFormState>(emptyForm);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [deleting, setDeleting] = useState<WordListItem | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [importOpen, setImportOpen] = useState(false);

  const dictMap = useMemo(
    () => new Map(dictionaries.map((d) => [d.id, d])),
    [dictionaries],
  );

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
    const controller = new AbortController();
    Promise.all([
      dictionariesApi.getAll(undefined, controller.signal).catch(() => []),
      partsOfSpeechApi.getAll(undefined, controller.signal).catch(() => []),
    ]).then(([dicts, posList]) => {
      if (controller.signal.aborted) return;
      setDictionaries(dicts);
      setAllPartsOfSpeech(posList);
    });
    return () => controller.abort();
  }, []);

  const loadWords = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError("");
      try {
        const res = await wordsApi.getAll(
          {
            search: searchParam || undefined,
            dictionaryId: dictParam ? Number(dictParam) : undefined,
            partOfSpeechId: posParam ? Number(posParam) : undefined,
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
        setError(extractApiErrorMessage(err, "So'zlarni yuklab bo'lmadi."));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [searchParam, dictParam, posParam, pageParam, limitParam],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadWords(controller.signal);
    return () => controller.abort();
  }, [loadWords]);

  const filterPosOptions = useMemo(() => {
    const dictId = Number(dictParam);
    if (!dictId) return allPartsOfSpeech;
    const dict = dictMap.get(dictId);
    if (!dict) return allPartsOfSpeech;
    return allPartsOfSpeech.filter((p) => p.languageId === dict.sourceLanguageId);
  }, [dictParam, dictMap, allPartsOfSpeech]);

  const modalPosOptions = useMemo(() => {
    const dictId = Number(form.dictionaryId);
    if (!dictId) return [];
    const dict = dictMap.get(dictId);
    if (!dict) return [];
    return allPartsOfSpeech.filter((p) => p.languageId === dict.sourceLanguageId);
  }, [form.dictionaryId, dictMap, allPartsOfSpeech]);

  const openCreate = useCallback(() => {
    setEditing(null);
    setForm({
      dictionaryId: dictParam || "",
      partOfSpeechId: "",
      value: "",
    });
    setFormError("");
    setModalOpen(true);
  }, [dictParam]);

  useEffect(() => {
    if (searchParams.get("create") === "1" && canCreate) {
      openCreate();
      const next = new URLSearchParams(searchParams);
      next.delete("create");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, canCreate, openCreate, setSearchParams]);

  function updateQuery(updates: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    setSearchParams(next);
  }

  function openEdit(word: WordListItem) {
    setEditing(word);
    setForm({
      dictionaryId: String(word.dictionaryId),
      partOfSpeechId: String(word.partOfSpeechId),
      value: word.value,
    });
    setFormError("");
    setModalOpen(true);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const dictionaryId = Number(form.dictionaryId);
    const partOfSpeechId = Number(form.partOfSpeechId);
    const value = form.value.trim();

    if (!dictionaryId || !partOfSpeechId || !value) {
      setFormError("Lug'at, so'z turkumi va so'z maydonlari majburiy.");
      return;
    }

    setSubmitting(true);
    setFormError("");

    try {
      if (editing) {
        await wordsApi.update(editing.id, { partOfSpeechId, value });
        toast.success("So'z yangilandi.");
      } else {
        await wordsApi.create({ dictionaryId, partOfSpeechId, value });
        toast.success("Yangi so'z qo'shildi.");
      }
      setModalOpen(false);
      await loadWords();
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
      await wordsApi.remove(deleting.id);
      toast.success("So'z o'chirildi.");
      setDeleting(null);
      await loadWords();
    } catch (err) {
      setDeleteError(extractApiErrorMessage(err));
    } finally {
      setDeleteLoading(false);
    }
  }

  const columns: TableColumn<WordListItem>[] = [
    {
      key: "value",
      header: "So'z",
      render: (word) => (
        <Link
          to={`/words/${word.id}`}
          className="font-serif text-base font-semibold text-[#0F172A] hover:text-[#2F55D4] hover:underline"
        >
          {word.value}
        </Link>
      ),
    },
    {
      key: "partOfSpeech",
      header: "Turkum",
      render: (word) => (
        <Badge variant={getPosBadgeVariant(word.partOfSpeech?.title ?? "")}>
          {word.partOfSpeech?.title ?? "-"}
        </Badge>
      ),
    },
    {
      key: "meaningsCount",
      header: "Ma'nolar",
      render: (word) => word._count?.meanings ?? 0,
    },
    {
      key: "dictionary",
      header: "Lug'at",
      render: (word) =>
        dictMap.get(word.dictionaryId)?.title ?? `Lug'at #${word.dictionaryId}`,
    },
    {
      key: "actions",
      header: "Amallar",
      className: "text-right",
      render: (word) => (
        <div className="flex justify-end gap-2">
          <Link
            to={`/words/${word.id}`}
            className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[#CBD5E1] bg-white px-3.5 text-sm font-medium text-[#0F172A] transition hover:bg-slate-50"
          >
            Ko'rish
          </Link>
          {canUpdate && (
            <Button variant="secondary" onClick={() => openEdit(word)}>
              Tahrirlash
            </Button>
          )}
          {canDelete && (
            <Button
              variant="ghost"
              className="text-[#B91C1C] hover:bg-red-50 hover:text-[#B91C1C]"
              onClick={() => {
                setDeleteError("");
                setDeleting(word);
              }}
            >
              O'chirish
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="So'zlar"
        description="Lug'atlardagi so'zlar ro'yxati, qidiruv va tahrirlash."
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

      <div className="mb-5 grid grid-cols-1 gap-4 rounded-xl border border-[#E2E8F0] bg-white p-4 sm:grid-cols-3">
        <FormField label="Qidirish" htmlFor="words-search">
          <Input
            id="words-search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="So'z bo'yicha qidirish..."
          />
        </FormField>

        <FormField label="Lug'at" htmlFor="words-dict-filter">
          <Select
            id="words-dict-filter"
            value={dictParam}
            onChange={(e) =>
              updateQuery({
                dictionaryId: e.target.value,
                partOfSpeechId: null,
                page: "1",
              })
            }
          >
            <option value="">Barcha lug'atlar</option>
            {dictionaries.map((dict) => (
              <option key={dict.id} value={dict.id}>
                {dict.title}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField label="So'z turkumi" htmlFor="words-pos-filter">
          <Select
            id="words-pos-filter"
            value={posParam}
            onChange={(e) =>
              updateQuery({ partOfSpeechId: e.target.value, page: "1" })
            }
          >
            <option value="">Barcha turkumlar</option>
            {filterPosOptions.map((pos) => (
              <option key={pos.id} value={pos.id}>
                {pos.title}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <DataTable
        columns={columns}
        data={items}
        rowKey={(w) => w.id}
        loading={loading}
        error={error}
        onRetry={() => void loadWords()}
        emptyTitle="So'zlar topilmadi"
        emptyDescription="Tanlangan filterlar bo'yicha so'z topilmadi."
        emptyActionLabel={canCreate ? "Yaratish" : undefined}
        onEmptyAction={canCreate ? openCreate : undefined}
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "So'zni tahrirlash" : "Yangi so'z qo'shish"}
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
            <Button type="submit" form="word-form" disabled={submitting}>
              {submitting ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
          </>
        }
      >
        <form
          id="word-form"
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-4"
        >
          <FormField label="Lug'at" htmlFor="word-dict" required>
            <Select
              id="word-dict"
              disabled={Boolean(editing)}
              value={form.dictionaryId}
              onChange={(e) =>
                setForm({
                  ...form,
                  dictionaryId: e.target.value,
                  partOfSpeechId: "",
                })
              }
              required
            >
              <option value="">Lug'atni tanlang</option>
              {dictionaries.map((dict) => (
                <option key={dict.id} value={dict.id}>
                  {dict.title} ({dict.sourceLanguage?.shortCode} →{" "}
                  {dict.targetLanguage?.shortCode})
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="So'z turkumi" htmlFor="word-pos" required>
            <Select
              id="word-pos"
              disabled={!form.dictionaryId}
              value={form.partOfSpeechId}
              onChange={(e) =>
                setForm({ ...form, partOfSpeechId: e.target.value })
              }
              required
            >
              <option value="">
                {form.dictionaryId
                  ? "Turkumini tanlang"
                  : "Avval lug'atni tanlang"}
              </option>
              {modalPosOptions.map((pos) => (
                <option key={pos.id} value={pos.id}>
                  {pos.title} {pos.shortTitle ? `(${pos.shortTitle})` : ""}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField
            label="So'z"
            htmlFor="word-value"
            helpText="Qidiruv uchun ko'rinishi avtomatik hosil qilinadi."
            required
          >
            <Input
              id="word-value"
              value={form.value}
              onChange={(e) => setForm({ ...form, value: e.target.value })}
              maxLength={128}
              placeholder="Masalan: book"
              required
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
        title="So'zni o'chirish"
        message={`"${deleting?.value ?? ""}" so'zini va unga tegishli barcha ma'no, misol hamda talaffuzlarni o'chirishni tasdiqlaysizmi?`}
        loading={deleteLoading}
        error={deleteError}
      />

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        scope="words"
        defaultDictionaryId={dictParam ? Number(dictParam) : undefined}
        onSuccess={() => void loadWords()}
      />
    </div>
  );
}
