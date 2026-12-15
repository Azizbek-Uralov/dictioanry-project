import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import { extractApiErrorMessage } from "../api/client";
import {
  getLanguagesWithFallback,
  propertiesApi,
  propertyCategoriesApi,
} from "../api/endpoints";
import { Badge } from "../components/ui/Badge";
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
  PropertyCategoryDetail,
  PropertyCategoryItem,
  PropertyItem,
} from "../types/api";

interface CategoryFormState {
  languageId: string;
  title: string;
  description: string;
  isMutuallyExclusive: boolean;
  position: string;
}

interface PropertyFormState {
  value: string;
  description: string;
  position: string;
}

const emptyCatForm: CategoryFormState = {
  languageId: "",
  title: "",
  description: "",
  isMutuallyExclusive: false,
  position: "1",
};

const emptyPropForm: PropertyFormState = {
  value: "",
  description: "",
  position: "1",
};

export default function PropertyCategoriesPage() {
  const { can } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const canCreateCat = can("property-category:create");
  const canUpdateCat = can("property-category:update");
  const canDeleteCat = can("property-category:delete");

  const canCreateProp = can("property:create");
  const canUpdateProp = can("property:update");
  const canDeleteProp = can("property:delete");

  const languageFilterParam = searchParams.get("languageId") ?? "";
  const parsedLanguageId = languageFilterParam
    ? Number(languageFilterParam)
    : undefined;
  const activeLanguageId =
    parsedLanguageId && Number.isInteger(parsedLanguageId)
      ? parsedLanguageId
      : undefined;

  const [languages, setLanguages] = useState<LanguageItem[]>([]);
  const [categories, setCategories] = useState<PropertyCategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<PropertyCategoryDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  // Category modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<PropertyCategoryItem | null>(null);
  const [catForm, setCatForm] = useState<CategoryFormState>(emptyCatForm);
  const [catFormError, setCatFormError] = useState("");
  const [catSubmitting, setCatSubmitting] = useState(false);

  const [deletingCat, setDeletingCat] = useState<PropertyCategoryItem | null>(
    null,
  );
  const [deleteCatError, setDeleteCatError] = useState("");
  const [deleteCatLoading, setDeleteCatLoading] = useState(false);

  // Property modal
  const [propModalOpen, setPropModalOpen] = useState(false);
  const [editingProp, setEditingProp] = useState<PropertyItem | null>(null);
  const [propForm, setPropForm] = useState<PropertyFormState>(emptyPropForm);
  const [propFormError, setPropFormError] = useState("");
  const [propSubmitting, setPropSubmitting] = useState(false);

  const [deletingProp, setDeletingProp] = useState<PropertyItem | null>(null);
  const [deletePropError, setDeletePropError] = useState("");
  const [deletePropLoading, setDeletePropLoading] = useState(false);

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

  const loadCategories = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError("");
      try {
        const data = await propertyCategoriesApi.getAll(
          activeLanguageId ? { languageId: activeLanguageId } : undefined,
          signal,
        );
        if (signal?.aborted) return;
        setCategories(data);
        setSelectedId((prev) => {
          if (prev && data.some((c) => c.id === prev)) return prev;
          return data[0]?.id ?? null;
        });
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          extractApiErrorMessage(err, "Kategoriyalarni yuklab bo'lmadi."),
        );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [activeLanguageId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadCategories(controller.signal);
    return () => controller.abort();
  }, [loadCategories]);

  const loadDetail = useCallback(
    async (id: number, signal?: AbortSignal) => {
      setDetailLoading(true);
      setDetailError("");
      try {
        const data = await propertyCategoriesApi.getOne(id, signal);
        if (!signal?.aborted) setDetail(data);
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
    if (!selectedId) {
      setDetail(null);
      return;
    }
    const controller = new AbortController();
    void loadDetail(selectedId, controller.signal);
    return () => controller.abort();
  }, [selectedId, loadDetail]);

  function handleLanguageFilterChange(val: string) {
    const next = new URLSearchParams(searchParams);
    if (val) next.set("languageId", val);
    else next.delete("languageId");
    setSearchParams(next);
  }

  function openCreateCat() {
    setEditingCat(null);
    setCatForm({
      ...emptyCatForm,
      languageId: activeLanguageId
        ? String(activeLanguageId)
        : languages[0]
          ? String(languages[0].id)
          : "",
    });
    setCatFormError("");
    setCatModalOpen(true);
  }

  function openEditCat(cat: PropertyCategoryItem) {
    setEditingCat(cat);
    setCatForm({
      languageId: String(cat.languageId),
      title: cat.title,
      description: cat.description ?? "",
      isMutuallyExclusive: cat.isMutuallyExclusive,
      position: String(cat.position ?? 1),
    });
    setCatFormError("");
    setCatModalOpen(true);
  }

  async function handleSubmitCat(event: FormEvent) {
    event.preventDefault();
    const languageId = Number(catForm.languageId);
    const title = catForm.title.trim();
    const description = catForm.description.trim();
    const position = catForm.position.trim()
      ? Number(catForm.position)
      : undefined;

    if (!languageId || !title) {
      setCatFormError("Til va kategoriya nomi majburiy.");
      return;
    }

    setCatSubmitting(true);
    setCatFormError("");

    try {
      const payload = {
        languageId,
        title,
        ...(description ? { description } : {}),
        isMutuallyExclusive: catForm.isMutuallyExclusive,
        ...(position !== undefined ? { position } : {}),
      };
      if (editingCat) {
        await propertyCategoriesApi.update(editingCat.id, payload);
        toast.success("Kategoriya yangilandi.");
      } else {
        const created = await propertyCategoriesApi.create(payload);
        setSelectedId(created.id);
        toast.success("Yangi kategoriya qo'shildi.");
      }
      setCatModalOpen(false);
      await loadCategories();
      if (selectedId) await loadDetail(selectedId);
    } catch (err) {
      setCatFormError(extractApiErrorMessage(err));
    } finally {
      setCatSubmitting(false);
    }
  }

  async function handleDeleteCat() {
    if (!deletingCat) return;
    setDeleteCatLoading(true);
    setDeleteCatError("");
    try {
      await propertyCategoriesApi.remove(deletingCat.id);
      toast.success("Kategoriya o'chirildi.");
      if (selectedId === deletingCat.id) setSelectedId(null);
      setDeletingCat(null);
      await loadCategories();
    } catch (err) {
      setDeleteCatError(extractApiErrorMessage(err));
    } finally {
      setDeleteCatLoading(false);
    }
  }

  function openCreateProp() {
    setEditingProp(null);
    setPropForm({
      ...emptyPropForm,
      position: String((detail?.properties.length ?? 0) + 1),
    });
    setPropFormError("");
    setPropModalOpen(true);
  }

  function openEditProp(prop: PropertyItem) {
    setEditingProp(prop);
    setPropForm({
      value: prop.value,
      description: prop.description ?? "",
      position: String(prop.position ?? 1),
    });
    setPropFormError("");
    setPropModalOpen(true);
  }

  async function handleSubmitProp(event: FormEvent) {
    event.preventDefault();
    if (!selectedId) return;
    const value = propForm.value.trim();
    const description = propForm.description.trim();
    const position = propForm.position.trim()
      ? Number(propForm.position)
      : undefined;

    if (!value) {
      setPropFormError("Property qiymati majburiy.");
      return;
    }

    setPropSubmitting(true);
    setPropFormError("");

    try {
      if (editingProp) {
        await propertiesApi.update(editingProp.id, {
          value,
          ...(description ? { description } : {}),
          ...(position !== undefined ? { position } : {}),
        });
        toast.success("Property yangilandi.");
      } else {
        await propertiesApi.create({
          categoryId: selectedId,
          value,
          ...(description ? { description } : {}),
          ...(position !== undefined ? { position } : {}),
        });
        toast.success("Property qo'shildi.");
      }
      setPropModalOpen(false);
      await Promise.all([loadCategories(), loadDetail(selectedId)]);
    } catch (err) {
      setPropFormError(extractApiErrorMessage(err));
    } finally {
      setPropSubmitting(false);
    }
  }

  async function handleDeleteProp() {
    if (!deletingProp || !selectedId) return;
    setDeletePropLoading(true);
    setDeletePropError("");
    try {
      await propertiesApi.remove(deletingProp.id);
      toast.success("Property o'chirildi.");
      setDeletingProp(null);
      await Promise.all([loadCategories(), loadDetail(selectedId)]);
    } catch (err) {
      setDeletePropError(extractApiErrorMessage(err));
    } finally {
      setDeletePropLoading(false);
    }
  }

  const columns: TableColumn<PropertyCategoryItem>[] = [
    {
      key: "title",
      header: "Nomi",
      render: (cat) => (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-[#0F172A]">{cat.title}</span>
            {cat.isMutuallyExclusive && (
              <Badge variant="indigo">Bittasi tanlanadi</Badge>
            )}
          </div>
          {!activeLanguageId && (
            <p className="text-xs text-[#475569]">
              {languageMap.get(cat.languageId)?.title ?? `Til #${cat.languageId}`}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "count",
      header: "Property'lar",
      render: (cat) => cat._count?.properties ?? 0,
    },
    {
      key: "position",
      header: "Tartib",
      render: (cat) => cat.position,
    },
  ];

  if (canUpdateCat || canDeleteCat) {
    columns.push({
      key: "actions",
      header: "Amallar",
      className: "text-right",
      render: (cat) => (
        <div
          className="flex justify-end gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          {canUpdateCat && (
            <Button variant="secondary" onClick={() => openEditCat(cat)}>
              Tahrirlash
            </Button>
          )}
          {canDeleteCat && (
            <Button
              variant="ghost"
              className="text-[#B91C1C] hover:bg-red-50 hover:text-[#B91C1C]"
              onClick={() => {
                setDeleteCatError("");
                setDeletingCat(cat);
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
        title="Property kategoriyalari"
        description="Grammatik xususiyat kategoriyalari va ularning qiymatlari."
        secondaryAction={{
          label: "Import",
          onClick: () => setImportOpen(true),
          visible: canCreateCat,
        }}
        primaryAction={{
          label: "Yaratish",
          onClick: openCreateCat,
          visible: canCreateCat,
        }}
      />

      <div className="mb-5 flex flex-wrap items-end gap-4 rounded-xl border border-[#E2E8F0] bg-white p-4">
        <div className="w-full sm:w-64">
          <FormField label="Til bo'yicha filter" htmlFor="propcat-lang-filter">
            <Select
              id="propcat-lang-filter"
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0">
          <DataTable
            columns={columns}
            data={categories}
            rowKey={(cat) => cat.id}
            loading={loading}
            error={error}
            onRetry={() => void loadCategories()}
            selectedRowKey={selectedId}
            onRowClick={(cat) => setSelectedId(cat.id)}
            emptyTitle="Kategoriyalar topilmadi"
            emptyDescription="Tanlangan til uchun property kategoriyasi mavjud emas."
            emptyActionLabel={canCreateCat ? "Yaratish" : undefined}
            onEmptyAction={canCreateCat ? openCreateCat : undefined}
          />
        </div>

        <aside className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-lg font-semibold text-[#0F172A]">
              Property'lar
            </h2>
            {selectedId && canCreateProp && (
              <Button variant="primary" onClick={openCreateProp}>
                Qo'shish
              </Button>
            )}
          </div>

          {!selectedId ? (
            <p className="mt-3 text-sm text-[#475569]">
              Property'larni boshqarish uchun chapdan kategoriya tanlang.
            </p>
          ) : detailLoading ? (
            <div className="mt-4 space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : detailError ? (
            <p className="mt-3 text-sm text-[#B91C1C]">{detailError}</p>
          ) : detail ? (
            <div className="mt-4 space-y-3">
              <div className="rounded-lg bg-[#F8FAFC] px-3.5 py-2.5">
                <p className="text-sm font-semibold text-[#0F172A]">
                  {detail.title}
                </p>
                {detail.description && (
                  <p className="mt-0.5 text-xs text-[#475569]">
                    {detail.description}
                  </p>
                )}
              </div>

              {detail.properties.length === 0 ? (
                <p className="py-4 text-center text-sm text-[#475569]">
                  Bu kategoriyada property'lar yo'q.
                </p>
              ) : (
                <ul className="divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0]">
                  {detail.properties.map((prop) => (
                    <li
                      key={prop.id}
                      className="flex items-center justify-between gap-2 px-3.5 py-3"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[#0F172A]">
                          {prop.value}{" "}
                          <span className="text-xs font-normal text-[#475569]">
                            #{prop.position}
                          </span>
                        </p>
                        {prop.description && (
                          <p className="truncate text-xs text-[#475569]">
                            {prop.description}
                          </p>
                        )}
                      </div>
                      {(canUpdateProp || canDeleteProp) && (
                        <div className="flex shrink-0 gap-1">
                          {canUpdateProp && (
                            <Button
                              variant="ghost"
                              className="!px-2.5"
                              onClick={() => openEditProp(prop)}
                            >
                              Tahrirlash
                            </Button>
                          )}
                          {canDeleteProp && (
                            <Button
                              variant="ghost"
                              className="!px-2.5 text-[#B91C1C] hover:bg-red-50 hover:text-[#B91C1C]"
                              onClick={() => {
                                setDeletePropError("");
                                setDeletingProp(prop);
                              }}
                            >
                              O'chirish
                            </Button>
                          )}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </aside>
      </div>

      {/* Category Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={
          editingCat
            ? "Kategoriyani tahrirlash"
            : "Yangi property kategoriyasi"
        }
        disableClose={catSubmitting}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setCatModalOpen(false)}
              disabled={catSubmitting}
            >
              Bekor qilish
            </Button>
            <Button type="submit" form="cat-form" disabled={catSubmitting}>
              {catSubmitting ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
          </>
        }
      >
        <form
          id="cat-form"
          onSubmit={(e) => void handleSubmitCat(e)}
          className="space-y-4"
        >
          <FormField label="Til" htmlFor="cat-language" required>
            <Select
              id="cat-language"
              value={catForm.languageId}
              onChange={(e) =>
                setCatForm({ ...catForm, languageId: e.target.value })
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Nomi" htmlFor="cat-title" required>
              <Input
                id="cat-title"
                value={catForm.title}
                onChange={(e) =>
                  setCatForm({ ...catForm, title: e.target.value })
                }
                maxLength={64}
                required
              />
            </FormField>

            <FormField label="Tartib" htmlFor="cat-pos">
              <Input
                id="cat-pos"
                type="number"
                min={1}
                value={catForm.position}
                onChange={(e) =>
                  setCatForm({ ...catForm, position: e.target.value })
                }
              />
            </FormField>
          </div>

          <FormField label="Tavsif" htmlFor="cat-desc">
            <Textarea
              id="cat-desc"
              value={catForm.description}
              onChange={(e) =>
                setCatForm({ ...catForm, description: e.target.value })
              }
            />
          </FormField>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[10px] border border-[#E2E8F0] px-3.5 py-2">
            <input
              type="checkbox"
              checked={catForm.isMutuallyExclusive}
              onChange={(e) =>
                setCatForm({
                  ...catForm,
                  isMutuallyExclusive: e.target.checked,
                })
              }
              className="h-4 w-4 rounded border-slate-300 text-[#2F55D4]"
            />
            <span className="text-sm font-medium text-[#0F172A]">
              Bittasi tanlanadi (mutually exclusive)
            </span>
          </label>

          {catFormError && (
            <div
              role="alert"
              className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B91C1C]"
            >
              {catFormError}
            </div>
          )}
        </form>
      </Modal>

      {/* Property Modal */}
      <Modal
        open={propModalOpen}
        onClose={() => setPropModalOpen(false)}
        title={editingProp ? "Propertyni tahrirlash" : "Yangi property qo'shish"}
        disableClose={propSubmitting}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setPropModalOpen(false)}
              disabled={propSubmitting}
            >
              Bekor qilish
            </Button>
            <Button type="submit" form="prop-form" disabled={propSubmitting}>
              {propSubmitting ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
          </>
        }
      >
        <form
          id="prop-form"
          onSubmit={(e) => void handleSubmitProp(e)}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Qiymat" htmlFor="prop-value" required>
              <Input
                id="prop-value"
                value={propForm.value}
                onChange={(e) =>
                  setPropForm({ ...propForm, value: e.target.value })
                }
                maxLength={64}
                placeholder="Masalan: singular"
                required
              />
            </FormField>

            <FormField label="Tartib" htmlFor="prop-pos">
              <Input
                id="prop-pos"
                type="number"
                min={1}
                value={propForm.position}
                onChange={(e) =>
                  setPropForm({ ...propForm, position: e.target.value })
                }
              />
            </FormField>
          </div>

          <FormField label="Tavsif" htmlFor="prop-desc">
            <Textarea
              id="prop-desc"
              value={propForm.description}
              onChange={(e) =>
                setPropForm({ ...propForm, description: e.target.value })
              }
            />
          </FormField>

          {propFormError && (
            <div
              role="alert"
              className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B91C1C]"
            >
              {propFormError}
            </div>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingCat)}
        onClose={() => setDeletingCat(null)}
        onConfirm={() => void handleDeleteCat()}
        title="Kategoriyani o'chirish"
        message={`"${deletingCat?.title ?? ""}" kategoriyasini o'chirishni tasdiqlaysizmi?`}
        loading={deleteCatLoading}
        error={deleteCatError}
      />

      <ConfirmDialog
        open={Boolean(deletingProp)}
        onClose={() => setDeletingProp(null)}
        onConfirm={() => void handleDeleteProp()}
        title="Propertyni o'chirish"
        message={`"${deletingProp?.value ?? ""}" qiymatini o'chirishni tasdiqlaysizmi?`}
        loading={deletePropLoading}
        error={deletePropError}
      />

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        scope="propertyCategories"
        onSuccess={() => {
          void loadCategories();
          if (selectedId) void loadDetail(selectedId);
        }}
      />
    </div>
  );
}
