import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import { extractApiErrorMessage } from "../api/client";
import {
  getLanguagesWithFallback,
  partsOfSpeechApi,
  propertyCategoriesApi,
} from "../api/endpoints";
import { Badge, getPosBadgeVariant } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { DataTable, type TableColumn } from "../components/ui/DataTable";
import { FormField, Input, Select, Textarea } from "../components/ui/FormField";
import { Modal } from "../components/ui/Modal";
import { PageHeader } from "../components/ui/PageHeader";
import { Skeleton } from "../components/ui/Skeleton";
import { useAuth } from "../context/auth-context";
import { useToast } from "../context/toast-context";
import { ImportModal } from "../features/import/ImportModal";
import type {
  LanguageItem,
  PartOfSpeechItem,
  PropertyCategoryItem,
} from "../types/api";

interface PosFormState {
  languageId: string;
  title: string;
  shortTitle: string;
  description: string;
  position: string;
}

const emptyForm: PosFormState = {
  languageId: "",
  title: "",
  shortTitle: "",
  description: "",
  position: "1",
};

export default function PartsOfSpeechPage() {
  const { can } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const canCreate = can("part-of-speech:create");
  const canUpdate = can("part-of-speech:update");
  const canDelete = can("part-of-speech:delete");
  const canReadPropCategories = can("property-category:get-all");

  const languageFilterParam = searchParams.get("languageId") ?? "";
  const parsedLanguageId = languageFilterParam
    ? Number(languageFilterParam)
    : undefined;
  const activeLanguageId =
    parsedLanguageId && Number.isInteger(parsedLanguageId)
      ? parsedLanguageId
      : undefined;

  const [languages, setLanguages] = useState<LanguageItem[]>([]);
  const [items, setItems] = useState<PartOfSpeechItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedPos, setSelectedPos] = useState<PartOfSpeechItem | null>(null);
  const [langCategories, setLangCategories] = useState<PropertyCategoryItem[]>([]);
  const [checkedCategoryIds, setCheckedCategoryIds] = useState<number[]>([]);
  const [initialCategoryIds, setInitialCategoryIds] = useState<number[]>([]);
  const [panelLoading, setPanelLoading] = useState(false);
  const [panelError, setPanelError] = useState("");
  const [savingPanel, setSavingPanel] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PartOfSpeechItem | null>(null);
  const [form, setForm] = useState<PosFormState>(emptyForm);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [deleting, setDeleting] = useState<PartOfSpeechItem | null>(null);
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
      .catch(() => {
        // til ro'yxati bo'sh bo'lsa ham turkumlar yuklanaveradi
      });
    return () => controller.abort();
  }, []);

  const loadList = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError("");
      try {
        const data = await partsOfSpeechApi.getAll(
          activeLanguageId ? { languageId: activeLanguageId } : undefined,
          signal,
        );
        if (signal?.aborted) return;
        setItems(data);
        setSelectedPos((prev) => {
          if (prev && data.some((d) => d.id === prev.id)) {
            return data.find((d) => d.id === prev.id) ?? null;
          }
          return data[0] ?? null;
        });
      } catch (err) {
        if (signal?.aborted) return;
        setError(extractApiErrorMessage(err, "So'z turkumlarini yuklab bo'lmadi."));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [activeLanguageId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadList(controller.signal);
    return () => controller.abort();
  }, [loadList]);

  useEffect(() => {
    if (!selectedPos) {
      setLangCategories([]);
      setCheckedCategoryIds([]);
      setInitialCategoryIds([]);
      return;
    }

    const controller = new AbortController();
    setPanelLoading(true);
    setPanelError("");

    Promise.all([
      canReadPropCategories
        ? propertyCategoriesApi.getAll(
            { languageId: selectedPos.languageId },
            controller.signal,
          )
        : Promise.resolve([] as PropertyCategoryItem[]),
      partsOfSpeechApi.getPropertyCategories(selectedPos.id, controller.signal),
    ])
      .then(([allCats, linkedCats]) => {
        if (controller.signal.aborted) return;
        const linkedIds = linkedCats.map((c) => c.id);
        setLangCategories(allCats.length > 0 ? allCats : linkedCats);
        setCheckedCategoryIds(linkedIds);
        setInitialCategoryIds(linkedIds);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setPanelError(extractApiErrorMessage(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setPanelLoading(false);
      });

    return () => controller.abort();
  }, [selectedPos, canReadPropCategories]);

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

  function openEdit(item: PartOfSpeechItem) {
    setEditing(item);
    setForm({
      languageId: String(item.languageId),
      title: item.title,
      shortTitle: item.shortTitle ?? "",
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
    const shortTitle = form.shortTitle.trim();
    const description = form.description.trim();
    const position = form.position.trim() ? Number(form.position) : undefined;

    if (!languageId || !title) {
      setFormError("Til va so'z turkumi nomi majburiy.");
      return;
    }

    if (position !== undefined && (!Number.isInteger(position) || position < 1)) {
      setFormError("Tartib 1 dan kichik bo'lmasligi kerak.");
      return;
    }

    setSubmitting(true);
    setFormError("");

    try {
      const payload = {
        languageId,
        title,
        ...(shortTitle ? { shortTitle } : {}),
        ...(description ? { description } : {}),
        ...(position !== undefined ? { position } : {}),
      };

      if (editing) {
        await partsOfSpeechApi.update(editing.id, payload);
        toast.success("So'z turkumi yangilandi.");
      } else {
        await partsOfSpeechApi.create(payload);
        toast.success("Yangi so'z turkumi qo'shildi.");
      }
      setModalOpen(false);
      await loadList();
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
      await partsOfSpeechApi.remove(deleting.id);
      toast.success("So'z turkumi o'chirildi.");
      setDeleting(null);
      await loadList();
    } catch (err) {
      setDeleteError(extractApiErrorMessage(err));
    } finally {
      setDeleteLoading(false);
    }
  }

  function toggleCategory(categoryId: number) {
    setCheckedCategoryIds((prev) =>
      prev.includes(categoryId)
        ? prev.filter((id) => id !== categoryId)
        : [...prev, categoryId],
    );
  }

  async function handleSaveCategories() {
    if (!selectedPos) return;
    setSavingPanel(true);
    setPanelError("");
    try {
      const updated = await partsOfSpeechApi.setPropertyCategories(
        selectedPos.id,
        checkedCategoryIds,
      );
      const nextIds = updated.map((c) => c.id);
      setCheckedCategoryIds(nextIds);
      setInitialCategoryIds(nextIds);
      toast.success("Property kategoriyalari saqlandi.");
    } catch (err) {
      setPanelError(extractApiErrorMessage(err));
    } finally {
      setSavingPanel(false);
    }
  }

  const isDirty = useMemo(() => {
    if (checkedCategoryIds.length !== initialCategoryIds.length) return true;
    const set = new Set(initialCategoryIds);
    return checkedCategoryIds.some((id) => !set.has(id));
  }, [checkedCategoryIds, initialCategoryIds]);

  const columns: TableColumn<PartOfSpeechItem>[] = [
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
      key: "shortTitle",
      header: "Qisqa nomi",
      render: (item) =>
        item.shortTitle ? (
          <Badge variant={getPosBadgeVariant(item.title)}>
            {item.shortTitle}
          </Badge>
        ) : (
          <span className="text-[#475569]">-</span>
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
        <div
          className="flex justify-end gap-2"
          onClick={(e) => e.stopPropagation()}
        >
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
        title="So'z turkumlari"
        description="Tillar bo'yicha so'z turkumlari va ularga biriktirilgan property kategoriyalari."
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
          <FormField label="Til bo'yicha filter" htmlFor="pos-lang-filter">
            <Select
              id="pos-lang-filter"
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0">
          <DataTable
            columns={columns}
            data={items}
            rowKey={(item) => item.id}
            loading={loading}
            error={error}
            onRetry={() => void loadList()}
            selectedRowKey={selectedPos?.id ?? null}
            onRowClick={(item) => setSelectedPos(item)}
            emptyTitle="So'z turkumlari topilmadi"
            emptyDescription="Tanlangan til uchun so'z turkumi mavjud emas."
            emptyActionLabel={canCreate ? "Yaratish" : undefined}
            onEmptyAction={canCreate ? openCreate : undefined}
          />
        </div>

        <aside className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <h2 className="font-serif text-lg font-semibold text-[#0F172A]">
            Property kategoriyalari
          </h2>
          {!selectedPos ? (
            <p className="mt-2 text-sm text-[#475569]">
              Biriktirilgan kategoriyalarni ko'rish uchun chapdan so'z turkumini
              tanlang.
            </p>
          ) : (
            <div className="mt-3 space-y-4">
              <div className="rounded-lg bg-[#F8FAFC] px-3.5 py-2.5">
                <p className="text-sm font-semibold text-[#0F172A]">
                  {selectedPos.title}
                </p>
                <p className="text-xs text-[#475569]">
                  {languageMap.get(selectedPos.languageId)?.title ??
                    `Til #${selectedPos.languageId}`}
                </p>
              </div>

              {panelLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : panelError ? (
                <p className="text-sm text-[#B91C1C]">{panelError}</p>
              ) : langCategories.length === 0 ? (
                <p className="text-sm text-[#475569]">
                  Bu til uchun property kategoriyalari topilmadi.
                </p>
              ) : (
                <ul className="space-y-2">
                  {langCategories.map((cat) => (
                    <li key={cat.id}>
                      <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[10px] border border-[#E2E8F0] px-3 py-2 hover:bg-slate-50">
                        <input
                          type="checkbox"
                          disabled={!canUpdate || savingPanel}
                          checked={checkedCategoryIds.includes(cat.id)}
                          onChange={() => toggleCategory(cat.id)}
                          className="h-4 w-4 rounded border-slate-300 text-[#2F55D4]"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-[#0F172A]">
                            {cat.title}
                          </p>
                        </div>
                      </label>
                    </li>
                  ))}
                </ul>
              )}

              {canUpdate && langCategories.length > 0 && (
                <Button
                  className="w-full"
                  disabled={!isDirty || savingPanel || panelLoading}
                  onClick={() => void handleSaveCategories()}
                >
                  {savingPanel ? "Saqlanmoqda..." : "Saqlash"}
                </Button>
              )}
            </div>
          )}
        </aside>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editing
            ? "So'z turkumini tahrirlash"
            : "Yangi so'z turkumi qo'shish"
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
            <Button type="submit" form="pos-form" disabled={submitting}>
              {submitting ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
          </>
        }
      >
        <form
          id="pos-form"
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-4"
        >
          <FormField label="Til" htmlFor="pos-language" required>
            <Select
              id="pos-language"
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

          <FormField label="Nomi" htmlFor="pos-title" required>
            <Input
              id="pos-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              maxLength={64}
              placeholder="Masalan: Noun"
              required
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Qisqa nomi" htmlFor="pos-short">
              <Input
                id="pos-short"
                value={form.shortTitle}
                onChange={(e) =>
                  setForm({ ...form, shortTitle: e.target.value })
                }
                maxLength={16}
                placeholder="Masalan: n."
              />
            </FormField>

            <FormField label="Tartib" htmlFor="pos-position">
              <Input
                id="pos-position"
                type="number"
                min={1}
                value={form.position}
                onChange={(e) => setForm({ ...form, position: e.target.value })}
              />
            </FormField>
          </div>

          <FormField label="Tavsif" htmlFor="pos-desc">
            <Textarea
              id="pos-desc"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="Qisqacha izoh..."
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
        title="So'z turkumini o'chirish"
        message={`"${deleting?.title ?? ""}" turkumini o'chirishni tasdiqlaysizmi?`}
        loading={deleteLoading}
        error={deleteError}
      />

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        scope="partsOfSpeech"
        onSuccess={() => void loadList()}
      />
    </div>
  );
}
