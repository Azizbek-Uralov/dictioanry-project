import { extractApiErrorMessage, getApiErrorStatus } from "../../api/client";
import {
  dictionariesApi,
  examplesApi,
  languagesApi,
  meaningsApi,
  partsOfSpeechApi,
  pronunciationCategoriesApi,
  pronunciationsApi,
  propertiesApi,
  propertyCategoriesApi,
  wordsApi,
} from "../../api/endpoints";
import type {
  CefrLevel,
  DictionaryItem,
  LanguageItem,
  PartOfSpeechItem,
  PronunciationCategoryItem,
  PropertyCategoryItem,
} from "../../types/api";
import { buildExecutionPlan } from "./plan";
import { IMPORT_ADAPTERS } from "./schema/adapters";
import type {
  ImportDictionaryInput,
  ImportDocument,
  ImportLanguageInput,
  ImportPartOfSpeechInput,
  ImportPronunciationCategoryInput,
  ImportPropertyCategoryInput,
  ImportSectionKey,
  ImportWordInput,
} from "./schema/document";
import type { ServerLookupContext } from "./validate";

export const IMPORT_CONCURRENCY = 4;

export interface SectionExecutionStats {
  section: ImportSectionKey;
  label: string;
  total: number;
  created: number;
  skipped: number;
  failed: number;
}

export interface ExecutionFailureItem {
  path: string;
  section: ImportSectionKey;
  label: string;
  message: string;
}

export interface ExecutionProgress {
  completedUnits: number;
  totalUnits: number;
  currentSection: ImportSectionKey | null;
  sectionStats: Record<ImportSectionKey, SectionExecutionStats>;
  etaSeconds: number | null;
}

export interface ImportExecutionResult {
  cancelled: boolean;
  elapsedMs: number;
  totalUnits: number;
  completedUnits: number;
  sectionStats: SectionExecutionStats[];
  failures: ExecutionFailureItem[];
  failedDocument: ImportDocument;
  notes: string[];
}

function norm(s: string): string {
  return s.trim().toLowerCase();
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort() {
      window.clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

async function withRetry<T>(
  fn: () => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  const backoffs = [400, 1000];
  let attempt = 0;
  while (true) {
    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    try {
      return await fn();
    } catch (err) {
      const status = getApiErrorStatus(err);
      const isRetryable = status === undefined || status >= 500;
      if (!isRetryable || attempt >= backoffs.length) {
        throw err;
      }
      await sleep(backoffs[attempt]!, signal);
      attempt++;
    }
  }
}

async function runPool<T>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<void>,
  signal?: AbortSignal,
): Promise<void> {
  let cursor = 0;
  const workerCount = Math.min(concurrency, items.length);
  const runners = Array.from({ length: workerCount }, async () => {
    while (!signal?.aborted) {
      const idx = cursor++;
      if (idx >= items.length) return;
      await worker(items[idx]!, idx);
    }
  });
  await Promise.all(runners);
}

export async function executeImportPlan(params: {
  document: ImportDocument;
  serverContext: ServerLookupContext;
  selectedDictionaryId?: number;
  signal: AbortSignal;
  onProgress: (progress: ExecutionProgress) => void;
}): Promise<ImportExecutionResult> {
  const { document, serverContext, selectedDictionaryId, signal, onProgress } =
    params;

  const plan = buildExecutionPlan(document);
  const startTime = Date.now();

  const statsMap: Record<ImportSectionKey, SectionExecutionStats> = {
    languages: {
      section: "languages",
      label: IMPORT_ADAPTERS.languages.label,
      total: document.languages?.length ?? 0,
      created: 0,
      skipped: 0,
      failed: 0,
    },
    partsOfSpeech: {
      section: "partsOfSpeech",
      label: IMPORT_ADAPTERS.partsOfSpeech.label,
      total: document.partsOfSpeech?.length ?? 0,
      created: 0,
      skipped: 0,
      failed: 0,
    },
    propertyCategories: {
      section: "propertyCategories",
      label: IMPORT_ADAPTERS.propertyCategories.label,
      total: document.propertyCategories?.length ?? 0,
      created: 0,
      skipped: 0,
      failed: 0,
    },
    pronunciationCategories: {
      section: "pronunciationCategories",
      label: IMPORT_ADAPTERS.pronunciationCategories.label,
      total: document.pronunciationCategories?.length ?? 0,
      created: 0,
      skipped: 0,
      failed: 0,
    },
    dictionaries: {
      section: "dictionaries",
      label: IMPORT_ADAPTERS.dictionaries.label,
      total: document.dictionaries?.length ?? 0,
      created: 0,
      skipped: 0,
      failed: 0,
    },
    words: {
      section: "words",
      label: IMPORT_ADAPTERS.words.label,
      total: document.words?.length ?? 0,
      created: 0,
      skipped: 0,
      failed: 0,
    },
  };

  let completedUnits = 0;
  let currentSection: ImportSectionKey | null = null;
  const failures: ExecutionFailureItem[] = [];
  const failedDocument: ImportDocument = { version: 1 };
  const notes = new Set<string>();

  function emitProgress() {
    const elapsedMs = Date.now() - startTime;
    let etaSeconds: number | null = null;
    if (completedUnits > 0 && completedUnits < plan.totalUnits) {
      const avgMsPerUnit = elapsedMs / completedUnits;
      etaSeconds = Math.max(
        1,
        Math.ceil(((plan.totalUnits - completedUnits) * avgMsPerUnit) / 1000),
      );
    }
    onProgress({
      completedUnits,
      totalUnits: plan.totalUnits,
      currentSection,
      sectionStats: {
        languages: { ...statsMap.languages },
        partsOfSpeech: { ...statsMap.partsOfSpeech },
        propertyCategories: { ...statsMap.propertyCategories },
        pronunciationCategories: { ...statsMap.pronunciationCategories },
        dictionaries: { ...statsMap.dictionaries },
        words: { ...statsMap.words },
      },
      etaSeconds,
    });
  }

  // Mutable caches updated as entities are created
  const langList: LanguageItem[] = [...serverContext.languages];
  const posList: PartOfSpeechItem[] = [...serverContext.partsOfSpeech];
  const propCatList: PropertyCategoryItem[] = [
    ...serverContext.propertyCategories,
  ];
  const pronCatList: PronunciationCategoryItem[] = [
    ...serverContext.pronunciationCategories,
  ];
  const dictList: DictionaryItem[] = [...serverContext.dictionaries];

  function findLanguageId(ref: string): number | undefined {
    const key = norm(ref);
    const found = langList.find(
      (l) =>
        norm(l.shortCode) === key ||
        norm(l.title) === key ||
        norm(l.nativeTitle) === key,
    );
    return found?.id;
  }

  function findPosId(languageId: number, ref: string): number | undefined {
    const key = norm(ref);
    const found = posList.find(
      (p) =>
        p.languageId === languageId &&
        (norm(p.title) === key || (p.shortTitle && norm(p.shortTitle) === key)),
    );
    return found?.id;
  }

  function findPronCatId(languageId: number, ref: string): number | undefined {
    const key = norm(ref);
    const found = pronCatList.find(
      (c) => c.languageId === languageId && norm(c.title) === key,
    );
    return found?.id;
  }

  function findDictionary(word: ImportWordInput): DictionaryItem | undefined {
    if (selectedDictionaryId) {
      return dictList.find((d) => d.id === selectedDictionaryId);
    }
    if (!word.dictionary) return undefined;
    const titleKey = norm(word.dictionary);
    let matches = dictList.filter((d) => norm(d.title) === titleKey);
    if (matches.length > 1 && word.sourceLanguage && word.targetLanguage) {
      const sId = findLanguageId(word.sourceLanguage);
      const tId = findLanguageId(word.targetLanguage);
      if (sId && tId) {
        matches = matches.filter(
          (d) => d.sourceLanguageId === sId && d.targetLanguageId === tId,
        );
      }
    }
    return matches.length === 1 ? matches[0] : undefined;
  }

  function recordFailure(
    section: ImportSectionKey,
    path: string,
    label: string,
    message: string,
    item: unknown,
  ) {
    statsMap[section].failed++;
    failures.push({ path, section, label, message });
    if (section === "languages") {
      failedDocument.languages = [
        ...(failedDocument.languages ?? []),
        item as ImportLanguageInput,
      ];
    } else if (section === "partsOfSpeech") {
      failedDocument.partsOfSpeech = [
        ...(failedDocument.partsOfSpeech ?? []),
        item as ImportPartOfSpeechInput,
      ];
    } else if (section === "propertyCategories") {
      failedDocument.propertyCategories = [
        ...(failedDocument.propertyCategories ?? []),
        item as ImportPropertyCategoryInput,
      ];
    } else if (section === "pronunciationCategories") {
      failedDocument.pronunciationCategories = [
        ...(failedDocument.pronunciationCategories ?? []),
        item as ImportPronunciationCategoryInput,
      ];
    } else if (section === "dictionaries") {
      failedDocument.dictionaries = [
        ...(failedDocument.dictionaries ?? []),
        item as ImportDictionaryInput,
      ];
    } else if (section === "words") {
      failedDocument.words = [
        ...(failedDocument.words ?? []),
        item as ImportWordInput,
      ];
    }
  }

  // 1. Languages
  if (document.languages?.length && !signal.aborted) {
    currentSection = "languages";
    emitProgress();
    for (let i = 0; i < document.languages.length; i++) {
      if (signal.aborted) break;
      const item = document.languages[i]!;
      try {
        const created = await withRetry(
          () =>
            languagesApi.create({
              title: item.title,
              nativeTitle: item.nativeTitle,
              shortCode: item.shortCode,
              isRtl: Boolean(item.isRtl),
            }),
          signal,
        );
        langList.push(created);
        statsMap.languages.created++;
      } catch (err) {
        if (signal.aborted) break;
        if (getApiErrorStatus(err) === 409) {
          statsMap.languages.skipped++;
        } else {
          recordFailure(
            "languages",
            `languages[${i}]`,
            item.title,
            extractApiErrorMessage(err),
            item,
          );
        }
      }
      completedUnits++;
      emitProgress();
    }
  }

  // 2. Parts of Speech
  if (document.partsOfSpeech?.length && !signal.aborted) {
    currentSection = "partsOfSpeech";
    emitProgress();
    for (let i = 0; i < document.partsOfSpeech.length; i++) {
      if (signal.aborted) break;
      const item = document.partsOfSpeech[i]!;
      const languageId = findLanguageId(item.language);
      if (!languageId) {
        recordFailure(
          "partsOfSpeech",
          `partsOfSpeech[${i}]`,
          item.title,
          `Til topilmadi: ${item.language}`,
          item,
        );
        completedUnits++;
        emitProgress();
        continue;
      }
      const existing = posList.find(
        (p) =>
          p.languageId === languageId && norm(p.title) === norm(item.title),
      );
      if (existing) {
        statsMap.partsOfSpeech.skipped++;
        completedUnits++;
        emitProgress();
        continue;
      }

      try {
        const created = await withRetry(
          () =>
            partsOfSpeechApi.create({
              languageId,
              title: item.title,
              ...(item.shortTitle ? { shortTitle: item.shortTitle } : {}),
              ...(item.description ? { description: item.description } : {}),
              ...(item.position ? { position: item.position } : {}),
            }),
          signal,
        );
        posList.push(created);
        statsMap.partsOfSpeech.created++;
      } catch (err) {
        if (signal.aborted) break;
        if (getApiErrorStatus(err) === 409) {
          statsMap.partsOfSpeech.skipped++;
        } else {
          recordFailure(
            "partsOfSpeech",
            `partsOfSpeech[${i}]`,
            item.title,
            extractApiErrorMessage(err),
            item,
          );
        }
      }
      completedUnits++;
      emitProgress();
    }
  }

  // 3. PropertyCategories (+ properties + POS links)
  if (document.propertyCategories?.length && !signal.aborted) {
    currentSection = "propertyCategories";
    emitProgress();
    for (let i = 0; i < document.propertyCategories.length; i++) {
      if (signal.aborted) break;
      const item = document.propertyCategories[i]!;
      const languageId = findLanguageId(item.language);
      if (!languageId) {
        recordFailure(
          "propertyCategories",
          `propertyCategories[${i}]`,
          item.title,
          `Til topilmadi: ${item.language}`,
          item,
        );
        completedUnits++;
        emitProgress();
        continue;
      }

      let categoryId: number | undefined;
      let existed = false;

      try {
        const created = await withRetry(
          () =>
            propertyCategoriesApi.create({
              languageId,
              title: item.title,
              ...(item.description ? { description: item.description } : {}),
              isMutuallyExclusive: Boolean(item.isMutuallyExclusive),
              ...(item.position ? { position: item.position } : {}),
            }),
          signal,
        );
        propCatList.push(created);
        categoryId = created.id;
        statsMap.propertyCategories.created++;
      } catch (err) {
        if (signal.aborted) break;
        if (getApiErrorStatus(err) === 409) {
          existed = true;
          statsMap.propertyCategories.skipped++;
          categoryId = propCatList.find(
            (c) =>
              c.languageId === languageId && norm(c.title) === norm(item.title),
          )?.id;
        } else {
          recordFailure(
            "propertyCategories",
            `propertyCategories[${i}]`,
            item.title,
            extractApiErrorMessage(err),
            item,
          );
          completedUnits++;
          emitProgress();
          continue;
        }
      }

      if (categoryId && item.properties?.length && !signal.aborted) {
        for (let pIdx = 0; pIdx < item.properties.length; pIdx++) {
          if (signal.aborted) break;
          const prop = item.properties[pIdx]!;
          try {
            await withRetry(
              () =>
                propertiesApi.create({
                  categoryId: categoryId!,
                  value: prop.value,
                  ...(prop.description
                    ? { description: prop.description }
                    : {}),
                  position: prop.position ?? pIdx + 1,
                }),
              signal,
            );
          } catch (err) {
            if (getApiErrorStatus(err) !== 409) {
              failures.push({
                path: `propertyCategories[${i}].properties[${pIdx}]`,
                section: "propertyCategories",
                label: `${item.title} -> ${prop.value}`,
                message: extractApiErrorMessage(err),
              });
            }
          }
        }
      }

      if (categoryId && item.partsOfSpeech?.length && !existed && !signal.aborted) {
        for (const posName of item.partsOfSpeech) {
          if (signal.aborted) break;
          const posId = findPosId(languageId, posName);
          if (!posId) continue;
          try {
            const currentLinks = await partsOfSpeechApi.getPropertyCategories(
              posId,
              signal,
            );
            const nextIds = Array.from(
              new Set([...currentLinks.map((c) => c.id), categoryId]),
            );
            await partsOfSpeechApi.setPropertyCategories(posId, nextIds);
          } catch (err) {
            failures.push({
              path: `propertyCategories[${i}].partsOfSpeech`,
              section: "propertyCategories",
              label: `${item.title} <-> ${posName}`,
              message: extractApiErrorMessage(err),
            });
          }
        }
      }

      completedUnits++;
      emitProgress();
    }
  }

  // 4. PronunciationCategories
  if (document.pronunciationCategories?.length && !signal.aborted) {
    currentSection = "pronunciationCategories";
    emitProgress();
    for (let i = 0; i < document.pronunciationCategories.length; i++) {
      if (signal.aborted) break;
      const item = document.pronunciationCategories[i]!;
      const languageId = findLanguageId(item.language);
      if (!languageId) {
        recordFailure(
          "pronunciationCategories",
          `pronunciationCategories[${i}]`,
          item.title,
          `Til topilmadi: ${item.language}`,
          item,
        );
        completedUnits++;
        emitProgress();
        continue;
      }

      try {
        const created = await withRetry(
          () =>
            pronunciationCategoriesApi.create({
              languageId,
              title: item.title,
              ...(item.description ? { description: item.description } : {}),
              ...(item.position ? { position: item.position } : {}),
            }),
          signal,
        );
        pronCatList.push(created);
        statsMap.pronunciationCategories.created++;
      } catch (err) {
        if (signal.aborted) break;
        if (getApiErrorStatus(err) === 409) {
          statsMap.pronunciationCategories.skipped++;
        } else {
          recordFailure(
            "pronunciationCategories",
            `pronunciationCategories[${i}]`,
            item.title,
            extractApiErrorMessage(err),
            item,
          );
        }
      }
      completedUnits++;
      emitProgress();
    }
  }

  // 5. Dictionaries
  if (document.dictionaries?.length && !signal.aborted) {
    currentSection = "dictionaries";
    emitProgress();
    for (let i = 0; i < document.dictionaries.length; i++) {
      if (signal.aborted) break;
      const item = document.dictionaries[i]!;
      const sourceLanguageId = findLanguageId(item.sourceLanguage);
      const targetLanguageId = findLanguageId(item.targetLanguage);
      if (!sourceLanguageId || !targetLanguageId) {
        recordFailure(
          "dictionaries",
          `dictionaries[${i}]`,
          item.title,
          "Manba yoki maqsad til topilmadi.",
          item,
        );
        completedUnits++;
        emitProgress();
        continue;
      }

      try {
        const created = await withRetry(
          () =>
            dictionariesApi.create({
              title: item.title,
              ...(item.description ? { description: item.description } : {}),
              sourceLanguageId,
              targetLanguageId,
              isActive: item.isActive ?? true,
            }),
          signal,
        );
        dictList.push(created);
        statsMap.dictionaries.created++;
      } catch (err) {
        if (signal.aborted) break;
        if (getApiErrorStatus(err) === 409) {
          statsMap.dictionaries.skipped++;
        } else {
          recordFailure(
            "dictionaries",
            `dictionaries[${i}]`,
            item.title,
            extractApiErrorMessage(err),
            item,
          );
        }
      }
      completedUnits++;
      emitProgress();
    }
  }

  // 6. Words (parallel concurrency <= 4)
  if (document.words?.length && !signal.aborted) {
    currentSection = "words";
    emitProgress();

    await runPool(
      document.words,
      IMPORT_CONCURRENCY,
      async (wordItem, idx) => {
        if (signal.aborted) return;

        const dict = findDictionary(wordItem);
        if (!dict) {
          recordFailure(
            "words",
            `words[${idx}]`,
            wordItem.value,
            "Lug'at topilmadi.",
            wordItem,
          );
          completedUnits++;
          emitProgress();
          return;
        }

        const posId = findPosId(dict.sourceLanguageId, wordItem.partOfSpeech);
        if (!posId) {
          recordFailure(
            "words",
            `words[${idx}]`,
            wordItem.value,
            `So'z turkumi topilmadi: ${wordItem.partOfSpeech}`,
            wordItem,
          );
          completedUnits++;
          emitProgress();
          return;
        }

        let createdWordId: number;
        try {
          const createdWord = await withRetry(
            () =>
              wordsApi.create({
                dictionaryId: dict.id,
                partOfSpeechId: posId,
                value: wordItem.value,
              }),
            signal,
          );
          createdWordId = createdWord.id;
        } catch (err) {
          if (signal.aborted) return;
          if (getApiErrorStatus(err) === 409) {
            statsMap.words.skipped++;
            notes.add(
              "Mavjud so'zlar (409) va ularning bolalari (ma'no, misol, talaffuz) o'tkazib yuborildi.",
            );
          } else {
            recordFailure(
              "words",
              `words[${idx}]`,
              wordItem.value,
              extractApiErrorMessage(err),
              wordItem,
            );
          }
          completedUnits++;
          emitProgress();
          return;
        }

        let childErrorMessage = "";

        // Pronunciations (sequential within word)
        if (wordItem.pronunciations?.length && !signal.aborted) {
          for (let pIdx = 0; pIdx < wordItem.pronunciations.length; pIdx++) {
            if (signal.aborted) break;
            const pron = wordItem.pronunciations[pIdx]!;
            const catId = findPronCatId(dict.sourceLanguageId, pron.category);
            if (!catId) {
              childErrorMessage = `Talaffuz kategoriyasi topilmadi: ${pron.category}`;
              continue;
            }
            try {
              await withRetry(
                () =>
                  pronunciationsApi.create({
                    wordId: createdWordId,
                    categoryId: catId,
                    value: pron.value,
                    ...(pron.audio ? { audio: pron.audio } : {}),
                  }),
                signal,
              );
            } catch (err) {
              if (getApiErrorStatus(err) !== 409) {
                childErrorMessage = extractApiErrorMessage(err);
              }
            }
          }
        }

        // Meanings & Examples (sequential within word)
        if (wordItem.meanings?.length && !signal.aborted) {
          for (let mIdx = 0; mIdx < wordItem.meanings.length; mIdx++) {
            if (signal.aborted) break;
            const m = wordItem.meanings[mIdx]!;
            let meaningId: number;
            try {
              const createdMeaning = await withRetry(
                () =>
                  meaningsApi.create({
                    wordId: createdWordId,
                    ...(m.shortValue ? { shortValue: m.shortValue } : {}),
                    value: m.value,
                    ...(m.notes ? { notes: m.notes } : {}),
                    ...(m.cefrLevel
                      ? { cefrLevel: m.cefrLevel as CefrLevel }
                      : {}),
                    position: m.position ?? mIdx + 1,
                  }),
                signal,
              );
              meaningId = createdMeaning.id;
            } catch (err) {
              childErrorMessage = extractApiErrorMessage(err);
              continue;
            }

            if (m.examples?.length && !signal.aborted) {
              for (let eIdx = 0; eIdx < m.examples.length; eIdx++) {
                if (signal.aborted) break;
                const ex = m.examples[eIdx]!;
                try {
                  await withRetry(
                    () =>
                      examplesApi.create({
                        meaningId,
                        value: ex.value,
                        usage: ex.usage,
                      }),
                    signal,
                  );
                } catch (err) {
                  childErrorMessage = extractApiErrorMessage(err);
                }
              }
            }
          }
        }

        if (childErrorMessage) {
          recordFailure(
            "words",
            `words[${idx}]`,
            wordItem.value,
            `So'z yaratildi, lekin ba'zi ichki elementlarda xatolik: ${childErrorMessage}`,
            wordItem,
          );
        } else {
          statsMap.words.created++;
        }

        completedUnits++;
        emitProgress();
      },
      signal,
    );
  }

  const sectionStats = plan.sections.map((s) => statsMap[s.section]);

  return {
    cancelled: signal.aborted,
    elapsedMs: Date.now() - startTime,
    totalUnits: plan.totalUnits,
    completedUnits,
    sectionStats,
    failures,
    failedDocument,
    notes: Array.from(notes),
  };
}
