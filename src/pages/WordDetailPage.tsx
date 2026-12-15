import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { extractApiErrorMessage } from "../api/client";
import {
  examplesApi,
  meaningsApi,
  partsOfSpeechApi,
  pronunciationCategoriesApi,
  pronunciationsApi,
  wordsApi,
} from "../api/endpoints";
import {
  Badge,
  getCefrBadgeVariant,
  getPosBadgeVariant,
} from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { FormField, Input, Select, Textarea } from "../components/ui/FormField";
import { Modal } from "../components/ui/Modal";
import { Skeleton } from "../components/ui/Skeleton";
import { useAuth } from "../context/auth-context";
import { useToast } from "../context/toast-context";
import type {
  CefrLevel,
  ExampleItem,
  MeaningItem,
  PartOfSpeechItem,
  PronunciationCategoryItem,
  PronunciationItem,
  WordDetail,
} from "../types/api";

const CEFR_OPTIONS: CefrLevel[] = ["a1", "a2", "b1", "b2", "c1", "c2"];

export default function WordDetailPage() {
  const { id } = useParams();
  const wordId = Number(id);
  const navigate = useNavigate();
  const { can } = useAuth();
  const toast = useToast();

  const canUpdateWord = can("word:update");
  const canDeleteWord = can("word:delete");
  const canCreatePron = can("pronunciation:create");
  const canUpdatePron = can("pronunciation:update");
  const canDeletePron = can("pronunciation:delete");
  const canCreateMeaning = can("meaning:create");
  const canUpdateMeaning = can("meaning:update");
  const canDeleteMeaning = can("meaning:delete");
  const canCreateExample = can("example:create");
  const canUpdateExample = can("example:update");
  const canDeleteExample = can("example:delete");

  const [word, setWord] = useState<WordDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [posOptions, setPosOptions] = useState<PartOfSpeechItem[]>([]);
  const [pronCategories, setPronCategories] = useState<
    PronunciationCategoryItem[]
  >([]);

  // Audio playback
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingPronId, setPlayingPronId] = useState<number | null>(null);

  // Word edit/delete
  const [wordModalOpen, setWordModalOpen] = useState(false);
  const [wordForm, setWordForm] = useState({ value: "", partOfSpeechId: "" });
  const [wordFormError, setWordFormError] = useState("");
  const [wordSubmitting, setWordSubmitting] = useState(false);
  const [deleteWordOpen, setDeleteWordOpen] = useState(false);
  const [deleteWordLoading, setDeleteWordLoading] = useState(false);
  const [deleteWordError, setDeleteWordError] = useState("");

  // Pronunciation modal/delete
  const [pronModalOpen, setPronModalOpen] = useState(false);
  const [editingPron, setEditingPron] = useState<PronunciationItem | null>(
    null,
  );
  const [pronForm, setPronForm] = useState({
    categoryId: "",
    value: "",
    audio: "",
  });
  const [pronError, setPronError] = useState("");
  const [pronSubmitting, setPronSubmitting] = useState(false);
  const [deletingPron, setDeletingPron] = useState<PronunciationItem | null>(
    null,
  );
  const [deletePronLoading, setDeletePronLoading] = useState(false);
  const [deletePronError, setDeletePronError] = useState("");

  // Meaning modal/delete
  const [meaningModalOpen, setMeaningModalOpen] = useState(false);
  const [editingMeaning, setEditingMeaning] = useState<MeaningItem | null>(
    null,
  );
  const [meaningForm, setMeaningForm] = useState({
    shortValue: "",
    value: "",
    notes: "",
    cefrLevel: "",
    position: "",
  });
  const [meaningError, setMeaningError] = useState("");
  const [meaningSubmitting, setMeaningSubmitting] = useState(false);
  const [deletingMeaning, setDeletingMeaning] = useState<MeaningItem | null>(
    null,
  );
  const [deleteMeaningLoading, setDeleteMeaningLoading] = useState(false);
  const [deleteMeaningError, setDeleteMeaningError] = useState("");

  // Example modal/delete
  const [exampleModalOpen, setExampleModalOpen] = useState(false);
  const [exampleMeaningId, setExampleMeaningId] = useState<number | null>(null);
  const [editingExample, setEditingExample] = useState<ExampleItem | null>(
    null,
  );
  const [exampleForm, setExampleForm] = useState({ value: "", usage: "" });
  const [exampleError, setExampleError] = useState("");
  const [exampleSubmitting, setExampleSubmitting] = useState(false);
  const [deletingExample, setDeletingExample] = useState<ExampleItem | null>(
    null,
  );
  const [deleteExampleLoading, setDeleteExampleLoading] = useState(false);
  const [deleteExampleError, setDeleteExampleError] = useState("");

  const loadWord = useCallback(
    async (signal?: AbortSignal) => {
      if (!Number.isInteger(wordId) || wordId <= 0) {
        setError("So'z identifikatori noto'g'ri.");
        setLoading(false);
        return;
      }
      setLoading(true);
      setError("");
      try {
        const data = await wordsApi.getOne(wordId, signal);
        if (signal?.aborted) return;
        setWord(data);

        const langId = data.dictionary?.sourceLanguageId;
        if (langId) {
          const [posList, catList] = await Promise.all([
            partsOfSpeechApi
              .getAll({ languageId: langId }, signal)
              .catch(() => []),
            pronunciationCategoriesApi
              .getAll({ languageId: langId }, signal)
              .catch(() => []),
          ]);
          if (!signal?.aborted) {
            setPosOptions(posList);
            setPronCategories(catList);
          }
        }
      } catch (err) {
        if (signal?.aborted) return;
        setError(extractApiErrorMessage(err, "So'zni yuklab bo'lmadi."));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [wordId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadWord(controller.signal);
    return () => {
      controller.abort();
      audioRef.current?.pause();
    };
  }, [loadWord]);

  function handlePlayAudio(pron: PronunciationItem) {
    if (!pron.audio) return;
    if (playingPronId === pron.id && audioRef.current) {
      audioRef.current.pause();
      setPlayingPronId(null);
      return;
    }
    audioRef.current?.pause();
    const audio = new Audio(pron.audio);
    audioRef.current = audio;
    setPlayingPronId(pron.id);
    audio.onended = () => setPlayingPronId(null);
    audio.onerror = () => {
      setPlayingPronId(null);
      toast.error("Audio faylni ijro etib bo'lmadi.");
    };
    void audio.play().catch(() => {
      setPlayingPronId(null);
      toast.error("Audio faylni ijro etib bo'lmadi.");
    });
  }

  // Word actions
  function openEditWord() {
    if (!word) return;
    setWordForm({
      value: word.value,
      partOfSpeechId: String(word.partOfSpeechId),
    });
    setWordFormError("");
    setWordModalOpen(true);
  }

  async function handleSaveWord(e: FormEvent) {
    e.preventDefault();
    if (!word) return;
    const value = wordForm.value.trim();
    const partOfSpeechId = Number(wordForm.partOfSpeechId);
    if (!value || !partOfSpeechId) {
      setWordFormError("So'z va so'z turkumi majburiy.");
      return;
    }
    setWordSubmitting(true);
    setWordFormError("");
    try {
      await wordsApi.update(word.id, { value, partOfSpeechId });
      toast.success("So'z yangilandi.");
      setWordModalOpen(false);
      await loadWord();
    } catch (err) {
      setWordFormError(extractApiErrorMessage(err));
    } finally {
      setWordSubmitting(false);
    }
  }

  async function handleDeleteWord() {
    if (!word) return;
    setDeleteWordLoading(true);
    setDeleteWordError("");
    try {
      await wordsApi.remove(word.id);
      toast.success("So'z o'chirildi.");
      navigate("/words", { replace: true });
    } catch (err) {
      setDeleteWordError(extractApiErrorMessage(err));
      setDeleteWordLoading(false);
    }
  }

  // Pronunciation actions
  function openCreatePron() {
    setEditingPron(null);
    setPronForm({
      categoryId: pronCategories[0] ? String(pronCategories[0].id) : "",
      value: "",
      audio: "",
    });
    setPronError("");
    setPronModalOpen(true);
  }

  function openEditPron(pron: PronunciationItem) {
    setEditingPron(pron);
    setPronForm({
      categoryId: String(pron.categoryId),
      value: pron.value,
      audio: pron.audio ?? "",
    });
    setPronError("");
    setPronModalOpen(true);
  }

  async function handleSavePron(e: FormEvent) {
    e.preventDefault();
    if (!word) return;
    const categoryId = Number(pronForm.categoryId);
    const value = pronForm.value.trim();
    const audio = pronForm.audio.trim();
    if (!categoryId || !value) {
      setPronError("Kategoriya va talaffuz matni majburiy.");
      return;
    }
    setPronSubmitting(true);
    setPronError("");
    try {
      if (editingPron) {
        await pronunciationsApi.update(editingPron.id, {
          categoryId,
          value,
          audio,
        });
        toast.success("Talaffuz yangilandi.");
      } else {
        await pronunciationsApi.create({
          wordId: word.id,
          categoryId,
          value,
          ...(audio ? { audio } : {}),
        });
        toast.success("Talaffuz qo'shildi.");
      }
      setPronModalOpen(false);
      await loadWord();
    } catch (err) {
      setPronError(extractApiErrorMessage(err));
    } finally {
      setPronSubmitting(false);
    }
  }

  async function handleDeletePron() {
    if (!deletingPron) return;
    setDeletePronLoading(true);
    setDeletePronError("");
    try {
      await pronunciationsApi.remove(deletingPron.id);
      toast.success("Talaffuz o'chirildi.");
      setDeletingPron(null);
      await loadWord();
    } catch (err) {
      setDeletePronError(extractApiErrorMessage(err));
    } finally {
      setDeletePronLoading(false);
    }
  }

  // Meaning actions
  function openCreateMeaning() {
    setEditingMeaning(null);
    setMeaningForm({
      shortValue: "",
      value: "",
      notes: "",
      cefrLevel: "",
      position: "",
    });
    setMeaningError("");
    setMeaningModalOpen(true);
  }

  function openEditMeaning(m: MeaningItem) {
    setEditingMeaning(m);
    setMeaningForm({
      shortValue: m.shortValue ?? "",
      value: m.value,
      notes: m.notes ?? "",
      cefrLevel: m.cefrLevel ?? "",
      position: String(m.position ?? 1),
    });
    setMeaningError("");
    setMeaningModalOpen(true);
  }

  async function handleSaveMeaning(e: FormEvent) {
    e.preventDefault();
    if (!word) return;
    const value = meaningForm.value.trim();
    const shortValue = meaningForm.shortValue.trim();
    const notes = meaningForm.notes.trim();
    const cefrLevel = meaningForm.cefrLevel
      ? (meaningForm.cefrLevel as CefrLevel)
      : undefined;
    const position = meaningForm.position.trim()
      ? Number(meaningForm.position)
      : undefined;

    if (!value) {
      setMeaningError("To'liq izoh majburiy.");
      return;
    }

    setMeaningSubmitting(true);
    setMeaningError("");
    try {
      if (editingMeaning) {
        await meaningsApi.update(editingMeaning.id, {
          shortValue,
          value,
          notes,
          ...(cefrLevel ? { cefrLevel } : {}),
          ...(position !== undefined ? { position } : {}),
        });
        toast.success("Ma'no yangilandi.");
      } else {
        await meaningsApi.create({
          wordId: word.id,
          ...(shortValue ? { shortValue } : {}),
          value,
          ...(notes ? { notes } : {}),
          ...(cefrLevel ? { cefrLevel } : {}),
          ...(position !== undefined ? { position } : {}),
        });
        toast.success("Yangi ma'no qo'shildi.");
      }
      setMeaningModalOpen(false);
      await loadWord();
    } catch (err) {
      setMeaningError(extractApiErrorMessage(err));
    } finally {
      setMeaningSubmitting(false);
    }
  }

  async function handleDeleteMeaning() {
    if (!deletingMeaning) return;
    setDeleteMeaningLoading(true);
    setDeleteMeaningError("");
    try {
      await meaningsApi.remove(deletingMeaning.id);
      toast.success("Ma'no o'chirildi.");
      setDeletingMeaning(null);
      await loadWord();
    } catch (err) {
      setDeleteMeaningError(extractApiErrorMessage(err));
    } finally {
      setDeleteMeaningLoading(false);
    }
  }

  // Example actions
  function openCreateExample(meaningId: number) {
    setEditingExample(null);
    setExampleMeaningId(meaningId);
    setExampleForm({ value: "", usage: "neutral" });
    setExampleError("");
    setExampleModalOpen(true);
  }

  function openEditExample(ex: ExampleItem) {
    setEditingExample(ex);
    setExampleMeaningId(ex.meaningId);
    setExampleForm({ value: ex.value, usage: ex.usage });
    setExampleError("");
    setExampleModalOpen(true);
  }

  async function handleSaveExample(e: FormEvent) {
    e.preventDefault();
    const value = exampleForm.value.trim();
    const usage = exampleForm.usage.trim();
    if (!value || !usage) {
      setExampleError("Misol gap va qo'llanish izohi majburiy.");
      return;
    }
    setExampleSubmitting(true);
    setExampleError("");
    try {
      if (editingExample) {
        await examplesApi.update(editingExample.id, { value, usage });
        toast.success("Misol yangilandi.");
      } else if (exampleMeaningId) {
        await examplesApi.create({ meaningId: exampleMeaningId, value, usage });
        toast.success("Misol qo'shildi.");
      }
      setExampleModalOpen(false);
      await loadWord();
    } catch (err) {
      setExampleError(extractApiErrorMessage(err));
    } finally {
      setExampleSubmitting(false);
    }
  }

  async function handleDeleteExample() {
    if (!deletingExample) return;
    setDeleteExampleLoading(true);
    setDeleteExampleError("");
    try {
      await examplesApi.remove(deletingExample.id);
      toast.success("Misol o'chirildi.");
      setDeletingExample(null);
      await loadWord();
    } catch (err) {
      setDeleteExampleError(extractApiErrorMessage(err));
    } finally {
      setDeleteExampleLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  if (error || !word) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
        <p className="text-sm font-medium text-[#B91C1C]">
          {error || "So'z topilmadi."}
        </p>
        <div className="mt-4 flex justify-center gap-3">
          <Button variant="secondary" onClick={() => void loadWord()}>
            Qayta urinish
          </Button>
          <Link
            to="/words"
            className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[#CBD5E1] bg-white px-4 text-sm font-medium text-[#0F172A]"
          >
            So'zlarga qaytish
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-sm text-[#475569]">
        <Link to="/words" className="hover:text-[#2F55D4] hover:underline">
          So'zlar
        </Link>{" "}
        / <span className="font-medium text-[#0F172A]">{word.value}</span>
      </nav>

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-[#0F172A] sm:text-4xl">
              {word.value}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <Badge variant={getPosBadgeVariant(word.partOfSpeech.title)}>
                {word.partOfSpeech.title}
              </Badge>
              <Link
                to={`/words?dictionaryId=${word.dictionaryId}`}
                className="text-sm font-medium text-[#2F55D4] hover:underline"
              >
                {word.dictionary.title}
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {canUpdateWord && (
              <Button variant="secondary" onClick={openEditWord}>
                Tahrirlash
              </Button>
            )}
            {canDeleteWord && (
              <Button
                variant="danger"
                onClick={() => {
                  setDeleteWordError("");
                  setDeleteWordOpen(true);
                }}
              >
                O'chirish
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Pronunciations */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
            Talaffuz
          </h2>
          {canCreatePron && (
            <Button variant="secondary" onClick={openCreatePron}>
              Qo'shish
            </Button>
          )}
        </div>

        {word.pronunciations.length === 0 ? (
          <p className="text-sm text-[#475569]">
            Hozircha talaffuz qo'shilmagan.
          </p>
        ) : (
          <ul className="divide-y divide-[#E2E8F0]">
            {word.pronunciations.map((pron) => (
              <li
                key={pron.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <Badge variant="neutral">{pron.category.title}</Badge>
                  <span className="font-mono text-base text-[#0F172A]">
                    {pron.value}
                  </span>
                  {pron.audio && (
                    <Button
                      variant="secondary"
                      onClick={() => handlePlayAudio(pron)}
                    >
                      {playingPronId === pron.id ? "To'xtatish" : "Eshitish"}
                    </Button>
                  )}
                </div>

                {(canUpdatePron || canDeletePron) && (
                  <div className="flex gap-2">
                    {canUpdatePron && (
                      <Button
                        variant="ghost"
                        onClick={() => openEditPron(pron)}
                      >
                        Tahrirlash
                      </Button>
                    )}
                    {canDeletePron && (
                      <Button
                        variant="ghost"
                        className="text-[#B91C1C] hover:bg-red-50 hover:text-[#B91C1C]"
                        onClick={() => {
                          setDeletePronError("");
                          setDeletingPron(pron);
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
      </section>

      {/* Meanings */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
            Ma'nolar
          </h2>
          {canCreateMeaning && (
            <Button onClick={openCreateMeaning}>Ma'no qo'shish</Button>
          )}
        </div>

        {word.meanings.length === 0 ? (
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 text-sm text-[#475569]">
            Hozircha ma'nolar qo'shilmagan.
          </div>
        ) : (
          <div className="space-y-4">
            {word.meanings.map((meaning, index) => (
              <article
                key={meaning.id}
                className="rounded-xl border border-[#E2E8F0] bg-white p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-sm font-semibold text-[#475569]">
                        {index + 1}.
                      </span>
                      {meaning.shortValue && (
                        <h3 className="text-lg font-semibold text-[#0F172A]">
                          {meaning.shortValue}
                        </h3>
                      )}
                      {meaning.cefrLevel && (
                        <Badge variant={getCefrBadgeVariant(meaning.cefrLevel)}>
                          {meaning.cefrLevel.toUpperCase()}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm leading-6 text-[#0F172A]">
                      {meaning.value}
                    </p>
                    {meaning.notes && (
                      <p className="text-xs italic text-[#475569]">
                        Izoh: {meaning.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {canCreateExample && (
                      <Button
                        variant="secondary"
                        onClick={() => openCreateExample(meaning.id)}
                      >
                        Misol qo'shish
                      </Button>
                    )}
                    {canUpdateMeaning && (
                      <Button
                        variant="ghost"
                        onClick={() => openEditMeaning(meaning)}
                      >
                        Tahrirlash
                      </Button>
                    )}
                    {canDeleteMeaning && (
                      <Button
                        variant="ghost"
                        className="text-[#B91C1C] hover:bg-red-50 hover:text-[#B91C1C]"
                        onClick={() => {
                          setDeleteMeaningError("");
                          setDeletingMeaning(meaning);
                        }}
                      >
                        O'chirish
                      </Button>
                    )}
                  </div>
                </div>

                <div className="mt-4 border-t border-[#E2E8F0] pt-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Misollar
                  </p>
                  {meaning.examples.length === 0 ? (
                    <p className="text-xs text-[#475569]">Misollar yo'q.</p>
                  ) : (
                    <ul className="space-y-2">
                      {meaning.examples.map((ex) => (
                        <li
                          key={ex.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F8FAFC] px-3.5 py-2.5"
                        >
                          <div className="space-y-1">
                            <p className="text-sm text-[#0F172A]">{ex.value}</p>
                            <Badge variant="neutral">{ex.usage}</Badge>
                          </div>
                          {(canUpdateExample || canDeleteExample) && (
                            <div className="flex gap-1">
                              {canUpdateExample && (
                                <Button
                                  variant="ghost"
                                  className="!px-2.5"
                                  onClick={() => openEditExample(ex)}
                                >
                                  Tahrirlash
                                </Button>
                              )}
                              {canDeleteExample && (
                                <Button
                                  variant="ghost"
                                  className="!px-2.5 text-[#B91C1C] hover:bg-red-50 hover:text-[#B91C1C]"
                                  onClick={() => {
                                    setDeleteExampleError("");
                                    setDeletingExample(ex);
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
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Word Edit Modal */}
      <Modal
        open={wordModalOpen}
        onClose={() => setWordModalOpen(false)}
        title="So'zni tahrirlash"
        disableClose={wordSubmitting}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setWordModalOpen(false)}
              disabled={wordSubmitting}
            >
              Bekor qilish
            </Button>
            <Button
              type="submit"
              form="detail-word-form"
              disabled={wordSubmitting}
            >
              {wordSubmitting ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
          </>
        }
      >
        <form
          id="detail-word-form"
          onSubmit={(e) => void handleSaveWord(e)}
          className="space-y-4"
        >
          <FormField label="So'z turkumi" htmlFor="dw-pos" required>
            <Select
              id="dw-pos"
              value={wordForm.partOfSpeechId}
              onChange={(e) =>
                setWordForm({ ...wordForm, partOfSpeechId: e.target.value })
              }
              required
            >
              {posOptions.map((pos) => (
                <option key={pos.id} value={pos.id}>
                  {pos.title}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="So'z" htmlFor="dw-value" required>
            <Input
              id="dw-value"
              value={wordForm.value}
              onChange={(e) =>
                setWordForm({ ...wordForm, value: e.target.value })
              }
              maxLength={128}
              required
            />
          </FormField>

          {wordFormError && (
            <div
              role="alert"
              className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B91C1C]"
            >
              {wordFormError}
            </div>
          )}
        </form>
      </Modal>

      {/* Pronunciation Modal */}
      <Modal
        open={pronModalOpen}
        onClose={() => setPronModalOpen(false)}
        title={editingPron ? "Talaffuzni tahrirlash" : "Talaffuz qo'shish"}
        disableClose={pronSubmitting}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setPronModalOpen(false)}
              disabled={pronSubmitting}
            >
              Bekor qilish
            </Button>
            <Button type="submit" form="pron-form" disabled={pronSubmitting}>
              {pronSubmitting ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
          </>
        }
      >
        <form
          id="pron-form"
          onSubmit={(e) => void handleSavePron(e)}
          className="space-y-4"
        >
          <FormField label="Kategoriya" htmlFor="pron-cat" required>
            <Select
              id="pron-cat"
              value={pronForm.categoryId}
              onChange={(e) =>
                setPronForm({ ...pronForm, categoryId: e.target.value })
              }
              required
            >
              <option value="">Kategoriyani tanlang</option>
              {pronCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.title}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Talaffuz" htmlFor="pron-val" required>
            <Input
              id="pron-val"
              value={pronForm.value}
              onChange={(e) =>
                setPronForm({ ...pronForm, value: e.target.value })
              }
              maxLength={128}
              placeholder="Masalan: /bʊk/"
              required
            />
          </FormField>

          <FormField
            label="Audio (yo'l yoki havola)"
            htmlFor="pron-audio"
            helpText="Fayl yuklash keyin qo'shiladi."
          >
            <Input
              id="pron-audio"
              value={pronForm.audio}
              onChange={(e) =>
                setPronForm({ ...pronForm, audio: e.target.value })
              }
              maxLength={256}
              placeholder="https://example.uz/book.mp3"
            />
          </FormField>

          {pronError && (
            <div
              role="alert"
              className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B91C1C]"
            >
              {pronError}
            </div>
          )}
        </form>
      </Modal>

      {/* Meaning Modal */}
      <Modal
        open={meaningModalOpen}
        onClose={() => setMeaningModalOpen(false)}
        title={editingMeaning ? "Ma'noni tahrirlash" : "Ma'no qo'shish"}
        disableClose={meaningSubmitting}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setMeaningModalOpen(false)}
              disabled={meaningSubmitting}
            >
              Bekor qilish
            </Button>
            <Button
              type="submit"
              form="meaning-form"
              disabled={meaningSubmitting}
            >
              {meaningSubmitting ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
          </>
        }
      >
        <form
          id="meaning-form"
          onSubmit={(e) => void handleSaveMeaning(e)}
          className="space-y-4"
        >
          <FormField label="Qisqa tarjima" htmlFor="m-short">
            <Input
              id="m-short"
              value={meaningForm.shortValue}
              onChange={(e) =>
                setMeaningForm({ ...meaningForm, shortValue: e.target.value })
              }
              maxLength={128}
              placeholder="Masalan: kitob"
            />
          </FormField>

          <FormField label="To'liq izoh" htmlFor="m-value" required>
            <Textarea
              id="m-value"
              value={meaningForm.value}
              onChange={(e) =>
                setMeaningForm({ ...meaningForm, value: e.target.value })
              }
              maxLength={2000}
              required
            />
          </FormField>

          <FormField label="Qo'shimcha izoh" htmlFor="m-notes">
            <Textarea
              id="m-notes"
              value={meaningForm.notes}
              onChange={(e) =>
                setMeaningForm({ ...meaningForm, notes: e.target.value })
              }
              maxLength={2000}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="CEFR darajasi" htmlFor="m-cefr">
              <Select
                id="m-cefr"
                value={meaningForm.cefrLevel}
                onChange={(e) =>
                  setMeaningForm({ ...meaningForm, cefrLevel: e.target.value })
                }
              >
                <option value="">Belgilanmagan</option>
                {CEFR_OPTIONS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl.toUpperCase()}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField
              label="Tartib"
              htmlFor="m-pos"
              helpText="Bo'sh qoldirilsa, oxiriga qo'shiladi."
            >
              <Input
                id="m-pos"
                type="number"
                min={1}
                value={meaningForm.position}
                onChange={(e) =>
                  setMeaningForm({ ...meaningForm, position: e.target.value })
                }
              />
            </FormField>
          </div>

          {meaningError && (
            <div
              role="alert"
              className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B91C1C]"
            >
              {meaningError}
            </div>
          )}
        </form>
      </Modal>

      {/* Example Modal */}
      <Modal
        open={exampleModalOpen}
        onClose={() => setExampleModalOpen(false)}
        title={editingExample ? "Misolni tahrirlash" : "Misol qo'shish"}
        disableClose={exampleSubmitting}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setExampleModalOpen(false)}
              disabled={exampleSubmitting}
            >
              Bekor qilish
            </Button>
            <Button
              type="submit"
              form="example-form"
              disabled={exampleSubmitting}
            >
              {exampleSubmitting ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
          </>
        }
      >
        <form
          id="example-form"
          onSubmit={(e) => void handleSaveExample(e)}
          className="space-y-4"
        >
          <FormField label="Misol gap" htmlFor="ex-val" required>
            <Textarea
              id="ex-val"
              value={exampleForm.value}
              onChange={(e) =>
                setExampleForm({ ...exampleForm, value: e.target.value })
              }
              maxLength={2000}
              required
            />
          </FormField>

          <FormField
            label="Qo'llanish izohi"
            htmlFor="ex-usage"
            helpText="Masalan: neutral, formal, informal"
            required
          >
            <Input
              id="ex-usage"
              value={exampleForm.usage}
              onChange={(e) =>
                setExampleForm({ ...exampleForm, usage: e.target.value })
              }
              maxLength={2000}
              required
            />
          </FormField>

          {exampleError && (
            <div
              role="alert"
              className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B91C1C]"
            >
              {exampleError}
            </div>
          )}
        </form>
      </Modal>

      {/* Confirm dialogs */}
      <ConfirmDialog
        open={deleteWordOpen}
        onClose={() => setDeleteWordOpen(false)}
        onConfirm={() => void handleDeleteWord()}
        title="So'zni o'chirish"
        message={`"${word.value}" so'zini o'chirishni tasdiqlaysizmi?`}
        loading={deleteWordLoading}
        error={deleteWordError}
      />

      <ConfirmDialog
        open={Boolean(deletingPron)}
        onClose={() => setDeletingPron(null)}
        onConfirm={() => void handleDeletePron()}
        title="Talaffuzni o'chirish"
        message={`"${deletingPron?.value ?? ""}" talaffuzini o'chirishni tasdiqlaysizmi?`}
        loading={deletePronLoading}
        error={deletePronError}
      />

      <ConfirmDialog
        open={Boolean(deletingMeaning)}
        onClose={() => setDeletingMeaning(null)}
        onConfirm={() => void handleDeleteMeaning()}
        title="Ma'noni o'chirish"
        message="Bu ma'no va unga tegishli misollar o'chiriladi. Davom etasizmi?"
        loading={deleteMeaningLoading}
        error={deleteMeaningError}
      />

      <ConfirmDialog
        open={Boolean(deletingExample)}
        onClose={() => setDeletingExample(null)}
        onConfirm={() => void handleDeleteExample()}
        title="Misolni o'chirish"
        message="Ushbu misol gapni o'chirishni tasdiqlaysizmi?"
        loading={deleteExampleLoading}
        error={deleteExampleError}
      />
    </div>
  );
}
