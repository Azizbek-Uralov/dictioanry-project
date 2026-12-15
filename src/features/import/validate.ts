import {
  dictionariesApi,
  getLanguagesWithFallback,
  partsOfSpeechApi,
  pronunciationCategoriesApi,
  propertyCategoriesApi,
} from "../../api/endpoints";
import type {
  CefrLevel,
  DictionaryItem,
  LanguageItem,
  PartOfSpeechItem,
  PronunciationCategoryItem,
  PropertyCategoryItem,
} from "../../types/api";
import { IMPORT_ADAPTERS, SECTION_ORDER } from "./schema/adapters";
import type {
  ImportDictionaryInput,
  ImportDocument,
  ImportExampleInput,
  ImportLanguageInput,
  ImportMeaningInput,
  ImportPartOfSpeechInput,
  ImportPronunciationCategoryInput,
  ImportPronunciationInput,
  ImportPropertyCategoryInput,
  ImportPropertyInput,
  ImportSectionKey,
  ImportWordInput,
} from "./schema/document";

const CEFR_SET = new Set<string>(["a1", "a2", "b1", "b2", "c1", "c2"]);

export interface ValidationIssue {
  path: string;
  section: ImportSectionKey | "general";
  severity: "error" | "warning";
  message: string;
}

export interface SectionValidationSummary {
  section: ImportSectionKey;
  label: string;
  total: number;
  valid: number;
  errorCount: number;
  warningCount: number;
}

export interface PreviewEntry {
  section: ImportSectionKey;
  sectionLabel: string;
  title: string;
  subtitle: string;
}

export interface ServerLookupContext {
  languages: LanguageItem[];
  partsOfSpeech: PartOfSpeechItem[];
  propertyCategories: PropertyCategoryItem[];
  pronunciationCategories: PronunciationCategoryItem[];
  dictionaries: DictionaryItem[];
}

export interface ValidationResult {
  isValid: boolean;
  canExecutePartial: boolean;
  blockedByPermissions: boolean;
  missingPermissions: string[];
  totalItems: number;
  issues: ValidationIssue[];
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  sectionSummaries: SectionValidationSummary[];
  preview: PreviewEntry[];
  validDocument: ImportDocument;
  invalidDocument: ImportDocument;
  serverContext: ServerLookupContext;
  selectedDictionaryId?: number;
}

function norm(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function cleanStr(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function cleanOptionalStr(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function checkUnknownKeys(
  obj: Record<string, unknown>,
  allowed: readonly string[],
  path: string,
  section: ImportSectionKey,
  issues: ValidationIssue[],
) {
  const allowedSet = new Set(allowed);
  for (const key of Object.keys(obj)) {
    if (!allowedSet.has(key)) {
      issues.push({
        path: `${path}.${key}`,
        section,
        severity: "warning",
        message: `Noma'lum kalit e'tiborsiz qoldirildi: "${key}"`,
      });
    }
  }
}

export async function validateImportDocument(params: {
  document: ImportDocument;
  initialWarnings?: string[];
  userPermissions: string[];
  selectedDictionaryId?: number;
  signal?: AbortSignal;
}): Promise<ValidationResult> {
  const {
    document,
    initialWarnings = [],
    userPermissions,
    selectedDictionaryId,
    signal,
  } = params;

  const permSet = new Set(userPermissions);
  const issues: ValidationIssue[] = initialWarnings.map((w) => ({
    path: "fayl",
    section: "general",
    severity: "warning",
    message: w,
  }));

  // 1. Serverdan mavjud ma'lumotnomalarni o'qish (faqat GET)
  const [languages, partsOfSpeech, propertyCategories, pronunciationCategories, dictionaries] =
    await Promise.all([
      permSet.has("language:get-all") || permSet.has("dictionary:get-all")
        ? getLanguagesWithFallback(signal)
            .then((r) => r.items)
            .catch(() => [] as LanguageItem[])
        : Promise.resolve([] as LanguageItem[]),
      permSet.has("part-of-speech:get-all")
        ? partsOfSpeechApi
            .getAll(undefined, signal)
            .catch(() => [] as PartOfSpeechItem[])
        : Promise.resolve([] as PartOfSpeechItem[]),
      permSet.has("property-category:get-all")
        ? propertyCategoriesApi
            .getAll(undefined, signal)
            .catch(() => [] as PropertyCategoryItem[])
        : Promise.resolve([] as PropertyCategoryItem[]),
      permSet.has("pronunciation-category:get-all")
        ? pronunciationCategoriesApi
            .getAll(undefined, signal)
            .catch(() => [] as PronunciationCategoryItem[])
        : Promise.resolve([] as PronunciationCategoryItem[]),
      permSet.has("dictionary:get-all")
        ? dictionariesApi
            .getAll(undefined, signal)
            .catch(() => [] as DictionaryItem[])
        : Promise.resolve([] as DictionaryItem[]),
    ]);

  const serverContext: ServerLookupContext = {
    languages,
    partsOfSpeech,
    propertyCategories,
    pronunciationCategories,
    dictionaries,
  };

  // Virtual language index (real id > 0 yoki in-file virtual key "infile:<shortCode>")
  interface LangRef {
    key: string;
    shortCode: string;
    title: string;
  }

  const langByLookup = new Map<string, LangRef>();
  for (const lang of languages) {
    const ref: LangRef = {
      key: `id:${lang.id}`,
      shortCode: lang.shortCode.toLowerCase(),
      title: lang.title.toLowerCase(),
    };
    langByLookup.set(lang.shortCode.toLowerCase(), ref);
    langByLookup.set(lang.title.toLowerCase(), ref);
    langByLookup.set(lang.nativeTitle.toLowerCase(), ref);
  }

  // Bo'limlar mavjudligini tekshirish
  let totalItems = 0;
  for (const sec of SECTION_ORDER) {
    const arr = document[sec];
    if (arr !== undefined) {
      if (!Array.isArray(arr)) {
        issues.push({
          path: sec,
          section: sec,
          severity: "error",
          message: `"${sec}" bo'limi massiv bo'lishi kerak.`,
        });
      } else {
        totalItems += arr.length;
      }
    }
  }

  if (totalItems === 0) {
    issues.push({
      path: "fayl",
      section: "general",
      severity: "error",
      message: "Faylda import qilinadigan birorta element topilmadi.",
    });
  }

  if (totalItems > 5000) {
    issues.push({
      path: "fayl",
      section: "general",
      severity: "warning",
      message: "Katta fayl, import uzoq davom etadi.",
    });
  }

  // Ruxsatlarni tekshirish
  const requiredPerms = new Set<string>();
  if (Array.isArray(document.languages) && document.languages.length > 0) {
    requiredPerms.add("language:create");
  }
  if (
    Array.isArray(document.partsOfSpeech) &&
    document.partsOfSpeech.length > 0
  ) {
    requiredPerms.add("part-of-speech:create");
  }
  if (
    Array.isArray(document.propertyCategories) &&
    document.propertyCategories.length > 0
  ) {
    requiredPerms.add("property-category:create");
    for (const cat of document.propertyCategories) {
      if (cat && Array.isArray(cat.properties) && cat.properties.length > 0) {
        requiredPerms.add("property:create");
      }
      if (
        cat &&
        Array.isArray(cat.partsOfSpeech) &&
        cat.partsOfSpeech.length > 0
      ) {
        requiredPerms.add("part-of-speech:update");
      }
    }
  }
  if (
    Array.isArray(document.pronunciationCategories) &&
    document.pronunciationCategories.length > 0
  ) {
    requiredPerms.add("pronunciation-category:create");
  }
  if (
    Array.isArray(document.dictionaries) &&
    document.dictionaries.length > 0
  ) {
    requiredPerms.add("dictionary:create");
  }
  if (Array.isArray(document.words) && document.words.length > 0) {
    requiredPerms.add("word:create");
    for (const word of document.words) {
      if (word && Array.isArray(word.meanings) && word.meanings.length > 0) {
        requiredPerms.add("meaning:create");
        for (const m of word.meanings) {
          if (m && Array.isArray(m.examples) && m.examples.length > 0) {
            requiredPerms.add("example:create");
          }
        }
      }
      if (
        word &&
        Array.isArray(word.pronunciations) &&
        word.pronunciations.length > 0
      ) {
        requiredPerms.add("pronunciation:create");
      }
    }
  }

  const missingPermissions = Array.from(requiredPerms).filter(
    (p) => !permSet.has(p),
  );
  const blockedByPermissions = missingPermissions.length > 0;

  const validDocument: ImportDocument = { version: 1 };
  const invalidDocument: ImportDocument = { version: 1 };
  const preview: PreviewEntry[] = [];
  const sectionSummaries: SectionValidationSummary[] = [];

  // 1) Languages
  const rawLanguages = Array.isArray(document.languages)
    ? document.languages
    : [];
  if (rawLanguages.length > 0) {
    const validLangs: ImportLanguageInput[] = [];
    const invalidLangs: ImportLanguageInput[] = [];
    const seenCodes = new Set<string>();
    const seenTitles = new Set<string>();
    let errCount = 0;
    let warnCount = 0;

    rawLanguages.forEach((raw, idx) => {
      const path = `languages[${idx}]`;
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        errCount++;
        issues.push({
          path,
          section: "languages",
          severity: "error",
          message: "Til yozuvi obyekt bo'lishi kerak.",
        });
        return;
      }
      const obj = raw as unknown as Record<string, unknown>;
      checkUnknownKeys(
        obj,
        IMPORT_ADAPTERS.languages.allowedFields,
        path,
        "languages",
        issues,
      );

      const title = cleanStr(obj.title);
      const nativeTitle = cleanStr(obj.nativeTitle);
      const shortCode = cleanStr(obj.shortCode).toLowerCase();
      const isRtl = typeof obj.isRtl === "boolean" ? obj.isRtl : false;

      let itemHasError = false;
      if (!title || title.length > 64) {
        itemHasError = true;
        issues.push({
          path: `${path}.title`,
          section: "languages",
          severity: "error",
          message: "title 1 dan 64 tagacha belgi bo'lishi shart.",
        });
      }
      if (!nativeTitle || nativeTitle.length > 64) {
        itemHasError = true;
        issues.push({
          path: `${path}.nativeTitle`,
          section: "languages",
          severity: "error",
          message: "nativeTitle 1 dan 64 tagacha belgi bo'lishi shart.",
        });
      }
      if (!shortCode || shortCode.length > 8) {
        itemHasError = true;
        issues.push({
          path: `${path}.shortCode`,
          section: "languages",
          severity: "error",
          message: "shortCode 1 dan 8 tagacha belgi bo'lishi shart.",
        });
      }
      if (obj.isRtl !== undefined && typeof obj.isRtl !== "boolean") {
        itemHasError = true;
        issues.push({
          path: `${path}.isRtl`,
          section: "languages",
          severity: "error",
          message: "isRtl boolean (true/false) bo'lishi kerak.",
        });
      }

      const normalizedItem: ImportLanguageInput = {
        title,
        nativeTitle,
        shortCode,
        isRtl,
      };

      if (itemHasError) {
        errCount++;
        invalidLangs.push(normalizedItem);
        return;
      }

      if (seenCodes.has(shortCode) || seenTitles.has(title.toLowerCase())) {
        warnCount++;
        issues.push({
          path,
          section: "languages",
          severity: "warning",
          message: `Fayl ichida takroriy til ("${title}" / "${shortCode}") — ikkinchisi o'tkazib yuboriladi.`,
        });
        return;
      }

      seenCodes.add(shortCode);
      seenTitles.add(title.toLowerCase());
      validLangs.push(normalizedItem);

      const ref: LangRef = langByLookup.get(shortCode) ?? {
        key: `infile:${shortCode}`,
        shortCode,
        title: title.toLowerCase(),
      };
      langByLookup.set(shortCode, ref);
      langByLookup.set(title.toLowerCase(), ref);
      langByLookup.set(nativeTitle.toLowerCase(), ref);

      if (preview.length < 5) {
        preview.push({
          section: "languages",
          sectionLabel: "Til",
          title: `${title} (${shortCode})`,
          subtitle: `${nativeTitle}${isRtl ? " • RTL" : " • LTR"}`,
        });
      }
    });

    if (validLangs.length > 0) validDocument.languages = validLangs;
    if (invalidLangs.length > 0) invalidDocument.languages = invalidLangs;
    sectionSummaries.push({
      section: "languages",
      label: "Tillar",
      total: rawLanguages.length,
      valid: validLangs.length,
      errorCount: errCount,
      warningCount: warnCount,
    });
  }

  // Build POS index (langKey -> Map<titleOrShortLower, posTitle>)
  const posByLang = new Map<string, Set<string>>();
  for (const pos of partsOfSpeech) {
    const langKey = `id:${pos.languageId}`;
    const set = posByLang.get(langKey) ?? new Set<string>();
    set.add(pos.title.toLowerCase());
    if (pos.shortTitle) set.add(pos.shortTitle.toLowerCase());
    posByLang.set(langKey, set);
  }

  // 2) PartsOfSpeech
  const rawPos = Array.isArray(document.partsOfSpeech)
    ? document.partsOfSpeech
    : [];
  if (rawPos.length > 0) {
    const validPos: ImportPartOfSpeechInput[] = [];
    const invalidPos: ImportPartOfSpeechInput[] = [];
    const seenPos = new Set<string>();
    let errCount = 0;
    let warnCount = 0;

    rawPos.forEach((raw, idx) => {
      const path = `partsOfSpeech[${idx}]`;
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        errCount++;
        issues.push({
          path,
          section: "partsOfSpeech",
          severity: "error",
          message: "So'z turkumi yozuvi obyekt bo'lishi kerak.",
        });
        return;
      }
      const obj = raw as unknown as Record<string, unknown>;
      checkUnknownKeys(
        obj,
        IMPORT_ADAPTERS.partsOfSpeech.allowedFields,
        path,
        "partsOfSpeech",
        issues,
      );

      const language = cleanStr(obj.language);
      const title = cleanStr(obj.title);
      const shortTitle = cleanOptionalStr(obj.shortTitle);
      const description = cleanOptionalStr(obj.description);
      const position =
        typeof obj.position === "number" ? obj.position : undefined;

      let itemHasError = false;
      const langRef = langByLookup.get(norm(language));
      if (!language || !langRef) {
        itemHasError = true;
        issues.push({
          path: `${path}.language`,
          section: "partsOfSpeech",
          severity: "error",
          message: `Til topilmadi: "${language || "-"}"`,
        });
      }
      if (!title || title.length > 64) {
        itemHasError = true;
        issues.push({
          path: `${path}.title`,
          section: "partsOfSpeech",
          severity: "error",
          message: "title 1 dan 64 tagacha belgi bo'lishi shart.",
        });
      }
      if (shortTitle && shortTitle.length > 16) {
        itemHasError = true;
        issues.push({
          path: `${path}.shortTitle`,
          section: "partsOfSpeech",
          severity: "error",
          message: "shortTitle 16 belgidan oshmasligi kerak.",
        });
      }
      if (
        obj.position !== undefined &&
        obj.position !== null &&
        (!Number.isInteger(obj.position) || (obj.position as number) < 1)
      ) {
        itemHasError = true;
        issues.push({
          path: `${path}.position`,
          section: "partsOfSpeech",
          severity: "error",
          message: "position 1 dan kichik bo'lmagan butun son bo'lishi kerak.",
        });
      }

      const normalizedItem: ImportPartOfSpeechInput = {
        language,
        title,
        shortTitle,
        description,
        position: position ?? null,
      };

      if (itemHasError || !langRef) {
        errCount++;
        invalidPos.push(normalizedItem);
        return;
      }

      const naturalKey = `${langRef.key}::${title.toLowerCase()}`;
      if (seenPos.has(naturalKey)) {
        warnCount++;
        issues.push({
          path,
          section: "partsOfSpeech",
          severity: "warning",
          message: `Fayl ichida takroriy so'z turkumi ("${title}") — ikkinchisi o'tkazib yuboriladi.`,
        });
        return;
      }
      seenPos.add(naturalKey);
      validPos.push(normalizedItem);

      const set = posByLang.get(langRef.key) ?? new Set<string>();
      set.add(title.toLowerCase());
      if (shortTitle) set.add(shortTitle.toLowerCase());
      posByLang.set(langRef.key, set);

      if (preview.length < 5) {
        preview.push({
          section: "partsOfSpeech",
          sectionLabel: "So'z turkumi",
          title,
          subtitle: `${language}${shortTitle ? ` (${shortTitle})` : ""}`,
        });
      }
    });

    if (validPos.length > 0) validDocument.partsOfSpeech = validPos;
    if (invalidPos.length > 0) invalidDocument.partsOfSpeech = invalidPos;
    sectionSummaries.push({
      section: "partsOfSpeech",
      label: "So'z turkumlari",
      total: rawPos.length,
      valid: validPos.length,
      errorCount: errCount,
      warningCount: warnCount,
    });
  }

  // 3) PropertyCategories
  const rawPropCats = Array.isArray(document.propertyCategories)
    ? document.propertyCategories
    : [];
  if (rawPropCats.length > 0) {
    const validCats: ImportPropertyCategoryInput[] = [];
    const invalidCats: ImportPropertyCategoryInput[] = [];
    const seenCats = new Set<string>();
    let errCount = 0;
    let warnCount = 0;

    rawPropCats.forEach((raw, idx) => {
      const path = `propertyCategories[${idx}]`;
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        errCount++;
        issues.push({
          path,
          section: "propertyCategories",
          severity: "error",
          message: "Kategoriya yozuvi obyekt bo'lishi kerak.",
        });
        return;
      }
      const obj = raw as unknown as Record<string, unknown>;
      checkUnknownKeys(
        obj,
        IMPORT_ADAPTERS.propertyCategories.allowedFields,
        path,
        "propertyCategories",
        issues,
      );

      const language = cleanStr(obj.language);
      const title = cleanStr(obj.title);
      const description = cleanOptionalStr(obj.description);
      const isMutuallyExclusive =
        typeof obj.isMutuallyExclusive === "boolean"
          ? obj.isMutuallyExclusive
          : false;
      const position =
        typeof obj.position === "number" ? obj.position : undefined;
      const posRefs = Array.isArray(obj.partsOfSpeech)
        ? obj.partsOfSpeech.map(cleanStr).filter(Boolean)
        : [];
      const rawProps = Array.isArray(obj.properties) ? obj.properties : [];

      let itemHasError = false;
      const langRef = langByLookup.get(norm(language));
      if (!language || !langRef) {
        itemHasError = true;
        issues.push({
          path: `${path}.language`,
          section: "propertyCategories",
          severity: "error",
          message: `Til topilmadi: "${language || "-"}"`,
        });
      }
      if (!title || title.length > 64) {
        itemHasError = true;
        issues.push({
          path: `${path}.title`,
          section: "propertyCategories",
          severity: "error",
          message: "title 1 dan 64 tagacha belgi bo'lishi shart.",
        });
      }

      if (langRef && posRefs.length > 0) {
        const langPosSet = posByLang.get(langRef.key) ?? new Set<string>();
        posRefs.forEach((pName, pIdx) => {
          if (!langPosSet.has(norm(pName))) {
            itemHasError = true;
            issues.push({
              path: `${path}.partsOfSpeech[${pIdx}]`,
              section: "propertyCategories",
              severity: "error",
              message: `"${language}" tilida "${pName}" so'z turkumi topilmadi.`,
            });
          }
        });
      }

      const cleanProps: ImportPropertyInput[] = [];
      const seenPropVals = new Set<string>();
      rawProps.forEach((pRaw, pIdx) => {
        const pPath = `${path}.properties[${pIdx}]`;
        if (!pRaw || typeof pRaw !== "object" || Array.isArray(pRaw)) {
          itemHasError = true;
          issues.push({
            path: pPath,
            section: "propertyCategories",
            severity: "error",
            message: "Property obyekt bo'lishi kerak.",
          });
          return;
        }
        const pObj = pRaw as Record<string, unknown>;
        checkUnknownKeys(
          pObj,
          ["value", "description", "position"],
          pPath,
          "propertyCategories",
          issues,
        );
        const val = cleanStr(pObj.value);
        if (!val || val.length > 64) {
          itemHasError = true;
          issues.push({
            path: `${pPath}.value`,
            section: "propertyCategories",
            severity: "error",
            message: "Property value 1 dan 64 tagacha belgi bo'lishi shart.",
          });
          return;
        }
        if (seenPropVals.has(val.toLowerCase())) {
          warnCount++;
          issues.push({
            path: pPath,
            section: "propertyCategories",
            severity: "warning",
            message: `Takroriy property "${val}" o'tkazib yuboriladi.`,
          });
          return;
        }
        seenPropVals.add(val.toLowerCase());
        cleanProps.push({
          value: val,
          description: cleanOptionalStr(pObj.description),
          position: typeof pObj.position === "number" ? pObj.position : null,
        });
      });

      const normalizedItem: ImportPropertyCategoryInput = {
        language,
        title,
        description,
        isMutuallyExclusive,
        position: position ?? null,
        partsOfSpeech: posRefs,
        properties: cleanProps,
      };

      if (itemHasError || !langRef) {
        errCount++;
        invalidCats.push(normalizedItem);
        return;
      }

      const naturalKey = `${langRef.key}::${title.toLowerCase()}`;
      if (seenCats.has(naturalKey)) {
        warnCount++;
        issues.push({
          path,
          section: "propertyCategories",
          severity: "warning",
          message: `Fayl ichida takroriy kategoriya ("${title}") — ikkinchisi o'tkazib yuboriladi.`,
        });
        return;
      }
      seenCats.add(naturalKey);
      validCats.push(normalizedItem);

      if (preview.length < 5) {
        preview.push({
          section: "propertyCategories",
          sectionLabel: "Property kategoriyasi",
          title,
          subtitle: `${language} • ${cleanProps.length} ta property`,
        });
      }
    });

    if (validCats.length > 0) validDocument.propertyCategories = validCats;
    if (invalidCats.length > 0) invalidDocument.propertyCategories = invalidCats;
    sectionSummaries.push({
      section: "propertyCategories",
      label: "Property kategoriyalari",
      total: rawPropCats.length,
      valid: validCats.length,
      errorCount: errCount,
      warningCount: warnCount,
    });
  }

  // Pronunciation category index (langKey -> Set<titleLower>)
  const pronCatByLang = new Map<string, Set<string>>();
  for (const cat of pronunciationCategories) {
    const langKey = `id:${cat.languageId}`;
    const set = pronCatByLang.get(langKey) ?? new Set<string>();
    set.add(cat.title.toLowerCase());
    pronCatByLang.set(langKey, set);
  }

  // 4) PronunciationCategories
  const rawPronCats = Array.isArray(document.pronunciationCategories)
    ? document.pronunciationCategories
    : [];
  if (rawPronCats.length > 0) {
    const validPronCats: ImportPronunciationCategoryInput[] = [];
    const invalidPronCats: ImportPronunciationCategoryInput[] = [];
    const seen = new Set<string>();
    let errCount = 0;
    let warnCount = 0;

    rawPronCats.forEach((raw, idx) => {
      const path = `pronunciationCategories[${idx}]`;
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        errCount++;
        issues.push({
          path,
          section: "pronunciationCategories",
          severity: "error",
          message: "Talaffuz kategoriyasi obyekt bo'lishi kerak.",
        });
        return;
      }
      const obj = raw as unknown as Record<string, unknown>;
      checkUnknownKeys(
        obj,
        IMPORT_ADAPTERS.pronunciationCategories.allowedFields,
        path,
        "pronunciationCategories",
        issues,
      );

      const language = cleanStr(obj.language);
      const title = cleanStr(obj.title);
      const description = cleanOptionalStr(obj.description);
      const position =
        typeof obj.position === "number" ? obj.position : undefined;

      let itemHasError = false;
      const langRef = langByLookup.get(norm(language));
      if (!language || !langRef) {
        itemHasError = true;
        issues.push({
          path: `${path}.language`,
          section: "pronunciationCategories",
          severity: "error",
          message: `Til topilmadi: "${language || "-"}"`,
        });
      }
      if (!title || title.length > 128) {
        itemHasError = true;
        issues.push({
          path: `${path}.title`,
          section: "pronunciationCategories",
          severity: "error",
          message: "title 1 dan 128 tagacha belgi bo'lishi shart.",
        });
      }

      const normalizedItem: ImportPronunciationCategoryInput = {
        language,
        title,
        description,
        position: position ?? null,
      };

      if (itemHasError || !langRef) {
        errCount++;
        invalidPronCats.push(normalizedItem);
        return;
      }

      const naturalKey = `${langRef.key}::${title.toLowerCase()}`;
      if (seen.has(naturalKey)) {
        warnCount++;
        issues.push({
          path,
          section: "pronunciationCategories",
          severity: "warning",
          message: `Fayl ichida takroriy talaffuz kategoriyasi ("${title}") — ikkinchisi o'tkazib yuboriladi.`,
        });
        return;
      }
      seen.add(naturalKey);
      validPronCats.push(normalizedItem);

      const set = pronCatByLang.get(langRef.key) ?? new Set<string>();
      set.add(title.toLowerCase());
      pronCatByLang.set(langRef.key, set);

      if (preview.length < 5) {
        preview.push({
          section: "pronunciationCategories",
          sectionLabel: "Talaffuz kategoriyasi",
          title,
          subtitle: language,
        });
      }
    });

    if (validPronCats.length > 0) {
      validDocument.pronunciationCategories = validPronCats;
    }
    if (invalidPronCats.length > 0) {
      invalidDocument.pronunciationCategories = invalidPronCats;
    }
    sectionSummaries.push({
      section: "pronunciationCategories",
      label: "Talaffuz kategoriyalari",
      total: rawPronCats.length,
      valid: validPronCats.length,
      errorCount: errCount,
      warningCount: warnCount,
    });
  }

  // Build dictionary lookup
  interface DictRef {
    key: string;
    title: string;
    sourceLangKey: string;
    targetLangKey: string;
  }
  const dictRefs: DictRef[] = dictionaries.map((d) => ({
    key: `id:${d.id}`,
    title: d.title.toLowerCase(),
    sourceLangKey: `id:${d.sourceLanguageId}`,
    targetLangKey: `id:${d.targetLanguageId}`,
  }));

  // 5) Dictionaries
  const rawDicts = Array.isArray(document.dictionaries)
    ? document.dictionaries
    : [];
  if (rawDicts.length > 0) {
    const validDicts: ImportDictionaryInput[] = [];
    const invalidDicts: ImportDictionaryInput[] = [];
    const seenDicts = new Set<string>();
    let errCount = 0;
    let warnCount = 0;

    rawDicts.forEach((raw, idx) => {
      const path = `dictionaries[${idx}]`;
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        errCount++;
        issues.push({
          path,
          section: "dictionaries",
          severity: "error",
          message: "Lug'at yozuvi obyekt bo'lishi kerak.",
        });
        return;
      }
      const obj = raw as unknown as Record<string, unknown>;
      checkUnknownKeys(
        obj,
        IMPORT_ADAPTERS.dictionaries.allowedFields,
        path,
        "dictionaries",
        issues,
      );

      const title = cleanStr(obj.title);
      const description = cleanOptionalStr(obj.description);
      const sourceLanguage = cleanStr(obj.sourceLanguage);
      const targetLanguage = cleanStr(obj.targetLanguage);
      const isActive =
        typeof obj.isActive === "boolean" ? obj.isActive : true;

      let itemHasError = false;
      const srcRef = langByLookup.get(norm(sourceLanguage));
      const tgtRef = langByLookup.get(norm(targetLanguage));

      if (!title || title.length > 128) {
        itemHasError = true;
        issues.push({
          path: `${path}.title`,
          section: "dictionaries",
          severity: "error",
          message: "title 1 dan 128 tagacha belgi bo'lishi shart.",
        });
      }
      if (!sourceLanguage || !srcRef) {
        itemHasError = true;
        issues.push({
          path: `${path}.sourceLanguage`,
          section: "dictionaries",
          severity: "error",
          message: `Manba til topilmadi: "${sourceLanguage || "-"}"`,
        });
      }
      if (!targetLanguage || !tgtRef) {
        itemHasError = true;
        issues.push({
          path: `${path}.targetLanguage`,
          section: "dictionaries",
          severity: "error",
          message: `Maqsad til topilmadi: "${targetLanguage || "-"}"`,
        });
      }
      if (srcRef && tgtRef && srcRef.key === tgtRef.key) {
        itemHasError = true;
        issues.push({
          path,
          section: "dictionaries",
          severity: "error",
          message: "Manba va maqsad til bir xil bo'lmasligi kerak.",
        });
      }

      const normalizedItem: ImportDictionaryInput = {
        title,
        description,
        sourceLanguage,
        targetLanguage,
        isActive,
      };

      if (itemHasError || !srcRef || !tgtRef) {
        errCount++;
        invalidDicts.push(normalizedItem);
        return;
      }

      const naturalKey = `${title.toLowerCase()}::${srcRef.key}::${tgtRef.key}`;
      if (seenDicts.has(naturalKey)) {
        warnCount++;
        issues.push({
          path,
          section: "dictionaries",
          severity: "warning",
          message: `Fayl ichida takroriy lug'at ("${title}") — ikkinchisi o'tkazib yuboriladi.`,
        });
        return;
      }
      seenDicts.add(naturalKey);
      validDicts.push(normalizedItem);

      dictRefs.push({
        key: `infile:${naturalKey}`,
        title: title.toLowerCase(),
        sourceLangKey: srcRef.key,
        targetLangKey: tgtRef.key,
      });

      if (preview.length < 5) {
        preview.push({
          section: "dictionaries",
          sectionLabel: "Lug'at",
          title,
          subtitle: `${sourceLanguage} → ${targetLanguage}`,
        });
      }
    });

    if (validDicts.length > 0) validDocument.dictionaries = validDicts;
    if (invalidDicts.length > 0) invalidDocument.dictionaries = invalidDicts;
    sectionSummaries.push({
      section: "dictionaries",
      label: "Lug'atlar",
      total: rawDicts.length,
      valid: validDicts.length,
      errorCount: errCount,
      warningCount: warnCount,
    });
  }

  // 6) Words
  const rawWords = Array.isArray(document.words) ? document.words : [];
  if (rawWords.length > 0) {
    const validWords: ImportWordInput[] = [];
    const invalidWords: ImportWordInput[] = [];
    const seenWords = new Set<string>();
    let errCount = 0;
    let warnCount = 0;

    const selectedDictRef = selectedDictionaryId
      ? dictRefs.find((d) => d.key === `id:${selectedDictionaryId}`)
      : undefined;

    rawWords.forEach((raw, idx) => {
      const path = `words[${idx}]`;
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        errCount++;
        issues.push({
          path,
          section: "words",
          severity: "error",
          message: "So'z yozuvi obyekt bo'lishi kerak.",
        });
        return;
      }
      const obj = raw as unknown as Record<string, unknown>;
      checkUnknownKeys(
        obj,
        IMPORT_ADAPTERS.words.allowedFields,
        path,
        "words",
        issues,
      );

      const dictTitle = cleanStr(obj.dictionary);
      const srcLangStr = cleanStr(obj.sourceLanguage);
      const tgtLangStr = cleanStr(obj.targetLanguage);
      const value = cleanStr(obj.value);
      const partOfSpeech = cleanStr(obj.partOfSpeech);

      let itemHasError = false;

      // Resolve dictionary
      let resolvedDict: DictRef | undefined = selectedDictRef;
      if (!resolvedDict) {
        if (!dictTitle) {
          itemHasError = true;
          issues.push({
            path: `${path}.dictionary`,
            section: "words",
            severity: "error",
            message:
              "Lug'at ko'rsatilmagan (faylda dictionary kaliti yoki interfeysdan lug'at tanlang).",
          });
        } else {
          let matches = dictRefs.filter((d) => d.title === norm(dictTitle));
          if (matches.length > 1 && srcLangStr && tgtLangStr) {
            const sRef = langByLookup.get(norm(srcLangStr));
            const tRef = langByLookup.get(norm(tgtLangStr));
            if (sRef && tRef) {
              matches = matches.filter(
                (d) =>
                  d.sourceLangKey === sRef.key &&
                  d.targetLangKey === tRef.key,
              );
            }
          }
          if (matches.length === 0) {
            itemHasError = true;
            issues.push({
              path: `${path}.dictionary`,
              section: "words",
              severity: "error",
              message: `Lug'at topilmadi: "${dictTitle}"`,
            });
          } else if (matches.length > 1) {
            itemHasError = true;
            issues.push({
              path: `${path}.dictionary`,
              section: "words",
              severity: "error",
              message: `"${dictTitle}" nomli bir nechta lug'at bor; sourceLanguage va targetLanguage ham ko'rsating.`,
            });
          } else {
            resolvedDict = matches[0];
          }
        }
      }

      if (!value || value.length > 128) {
        itemHasError = true;
        issues.push({
          path: `${path}.value`,
          section: "words",
          severity: "error",
          message: "So'z 1 dan 128 tagacha belgi bo'lishi shart.",
        });
      }

      if (!partOfSpeech) {
        itemHasError = true;
        issues.push({
          path: `${path}.partOfSpeech`,
          section: "words",
          severity: "error",
          message: "So'z turkumi (partOfSpeech) majburiy.",
        });
      } else if (resolvedDict) {
        const posSet =
          posByLang.get(resolvedDict.sourceLangKey) ?? new Set<string>();
        if (!posSet.has(norm(partOfSpeech))) {
          itemHasError = true;
          issues.push({
            path: `${path}.partOfSpeech`,
            section: "words",
            severity: "error",
            message: `Lug'atning manba tilida "${partOfSpeech}" so'z turkumi topilmadi.`,
          });
        }
      }

      // Pronunciations
      const rawProns = Array.isArray(obj.pronunciations)
        ? obj.pronunciations
        : [];
      const cleanProns: ImportPronunciationInput[] = [];
      rawProns.forEach((pRaw, pIdx) => {
        const pPath = `${path}.pronunciations[${pIdx}]`;
        if (!pRaw || typeof pRaw !== "object" || Array.isArray(pRaw)) {
          itemHasError = true;
          issues.push({
            path: pPath,
            section: "words",
            severity: "error",
            message: "Talaffuz obyekt bo'lishi kerak.",
          });
          return;
        }
        const pObj = pRaw as Record<string, unknown>;
        checkUnknownKeys(
          pObj,
          ["category", "value", "audio"],
          pPath,
          "words",
          issues,
        );
        const category = cleanStr(pObj.category);
        const pVal = cleanStr(pObj.value);
        const audio = cleanOptionalStr(pObj.audio);
        if (!category) {
          itemHasError = true;
          issues.push({
            path: `${pPath}.category`,
            section: "words",
            severity: "error",
            message: "Talaffuz kategoriyasi majburiy.",
          });
        } else if (resolvedDict) {
          const catSet =
            pronCatByLang.get(resolvedDict.sourceLangKey) ??
            new Set<string>();
          if (!catSet.has(norm(category))) {
            itemHasError = true;
            issues.push({
              path: `${pPath}.category`,
              section: "words",
              severity: "error",
              message: `Lug'atning manba tilida "${category}" talaffuz kategoriyasi topilmadi.`,
            });
          }
        }
        if (!pVal || pVal.length > 128) {
          itemHasError = true;
          issues.push({
            path: `${pPath}.value`,
            section: "words",
            severity: "error",
            message: "Talaffuz qiymati 1 dan 128 tagacha belgi bo'lishi shart.",
          });
        }
        if (audio && audio.length > 256) {
          itemHasError = true;
          issues.push({
            path: `${pPath}.audio`,
            section: "words",
            severity: "error",
            message: "Audio manzili 256 belgidan oshmasligi kerak.",
          });
        }
        cleanProns.push({ category, value: pVal, audio });
      });

      // Meanings
      const rawMeanings = Array.isArray(obj.meanings) ? obj.meanings : [];
      const cleanMeanings: ImportMeaningInput[] = [];
      rawMeanings.forEach((mRaw, mIdx) => {
        const mPath = `${path}.meanings[${mIdx}]`;
        if (!mRaw || typeof mRaw !== "object" || Array.isArray(mRaw)) {
          itemHasError = true;
          issues.push({
            path: mPath,
            section: "words",
            severity: "error",
            message: "Ma'no obyekt bo'lishi kerak.",
          });
          return;
        }
        const mObj = mRaw as Record<string, unknown>;
        checkUnknownKeys(
          mObj,
          [
            "shortValue",
            "value",
            "notes",
            "cefrLevel",
            "position",
            "examples",
          ],
          mPath,
          "words",
          issues,
        );
        const shortValue = cleanOptionalStr(mObj.shortValue);
        const mVal = cleanStr(mObj.value);
        const notes = cleanOptionalStr(mObj.notes);
        const rawCefr = cleanOptionalStr(mObj.cefrLevel);
        const cefrNormalized = rawCefr ? rawCefr.toLowerCase() : null;
        const posNum =
          typeof mObj.position === "number" ? mObj.position : null;

        if (shortValue && shortValue.length > 128) {
          itemHasError = true;
          issues.push({
            path: `${mPath}.shortValue`,
            section: "words",
            severity: "error",
            message: "shortValue 128 belgidan oshmasligi kerak.",
          });
        }
        if (!mVal || mVal.length > 2000) {
          itemHasError = true;
          issues.push({
            path: `${mPath}.value`,
            section: "words",
            severity: "error",
            message: "Ma'no izohi 1 dan 2000 tagacha belgi bo'lishi shart.",
          });
        }
        if (notes && notes.length > 2000) {
          itemHasError = true;
          issues.push({
            path: `${mPath}.notes`,
            section: "words",
            severity: "error",
            message: "notes 2000 belgidan oshmasligi kerak.",
          });
        }
        if (cefrNormalized && !CEFR_SET.has(cefrNormalized)) {
          itemHasError = true;
          issues.push({
            path: `${mPath}.cefrLevel`,
            section: "words",
            severity: "error",
            message: `Noto'g'ri CEFR darajasi: "${rawCefr}". Ruxsat etilgan: a1..c2.`,
          });
        }
        if (
          mObj.position !== undefined &&
          mObj.position !== null &&
          (!Number.isInteger(mObj.position) || (mObj.position as number) < 1)
        ) {
          itemHasError = true;
          issues.push({
            path: `${mPath}.position`,
            section: "words",
            severity: "error",
            message: "position 1 dan kichik bo'lmagan butun son bo'lishi kerak.",
          });
        }

        const rawExamples = Array.isArray(mObj.examples) ? mObj.examples : [];
        const cleanExamples: ImportExampleInput[] = [];
        rawExamples.forEach((eRaw, eIdx) => {
          const ePath = `${mPath}.examples[${eIdx}]`;
          if (!eRaw || typeof eRaw !== "object" || Array.isArray(eRaw)) {
            itemHasError = true;
            issues.push({
              path: ePath,
              section: "words",
              severity: "error",
              message: "Misol obyekt bo'lishi kerak.",
            });
            return;
          }
          const eObj = eRaw as Record<string, unknown>;
          checkUnknownKeys(eObj, ["value", "usage"], ePath, "words", issues);
          const eVal = cleanStr(eObj.value);
          const eUsage = cleanStr(eObj.usage);
          if (!eVal || eVal.length > 2000) {
            itemHasError = true;
            issues.push({
              path: `${ePath}.value`,
              section: "words",
              severity: "error",
              message: "Misol gap 1 dan 2000 tagacha belgi bo'lishi shart.",
            });
          }
          if (!eUsage || eUsage.length > 2000) {
            itemHasError = true;
            issues.push({
              path: `${ePath}.usage`,
              section: "words",
              severity: "error",
              message: "Misol usage maydoni majburiy.",
            });
          }
          cleanExamples.push({ value: eVal, usage: eUsage });
        });

        cleanMeanings.push({
          shortValue,
          value: mVal,
          notes,
          cefrLevel: cefrNormalized as CefrLevel | null,
          position: posNum,
          examples: cleanExamples,
        });
      });

      const normalizedItem: ImportWordInput = {
        ...(dictTitle ? { dictionary: dictTitle } : {}),
        ...(srcLangStr ? { sourceLanguage: srcLangStr } : {}),
        ...(tgtLangStr ? { targetLanguage: tgtLangStr } : {}),
        value,
        partOfSpeech,
        ...(cleanProns.length > 0 ? { pronunciations: cleanProns } : {}),
        ...(cleanMeanings.length > 0 ? { meanings: cleanMeanings } : {}),
      };

      if (itemHasError || !resolvedDict) {
        errCount++;
        invalidWords.push(normalizedItem);
        return;
      }

      const wordKey = `${resolvedDict.key}::${norm(partOfSpeech)}::${norm(value)}`;
      if (seenWords.has(wordKey)) {
        warnCount++;
        issues.push({
          path,
          section: "words",
          severity: "warning",
          message: `Fayl ichida takroriy so'z ("${value}") — ikkinchisi o'tkazib yuboriladi.`,
        });
        return;
      }
      seenWords.add(wordKey);
      validWords.push(normalizedItem);

      if (preview.length < 5) {
        preview.push({
          section: "words",
          sectionLabel: "So'z",
          title: value,
          subtitle: `${partOfSpeech} • ${cleanMeanings.length} ma'no, ${cleanProns.length} talaffuz`,
        });
      }
    });

    if (validWords.length > 0) validDocument.words = validWords;
    if (invalidWords.length > 0) invalidDocument.words = invalidWords;
    sectionSummaries.push({
      section: "words",
      label: "So'zlar",
      total: rawWords.length,
      valid: validWords.length,
      errorCount: errCount,
      warningCount: warnCount,
    });
  }

  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");

  const validItemCount = SECTION_ORDER.reduce(
    (sum, sec) => sum + (validDocument[sec]?.length ?? 0),
    0,
  );

  return {
    isValid: errors.length === 0 && !blockedByPermissions && totalItems > 0,
    canExecutePartial: validItemCount > 0 && !blockedByPermissions,
    blockedByPermissions,
    missingPermissions,
    totalItems,
    issues,
    errors,
    warnings,
    sectionSummaries,
    preview,
    validDocument,
    invalidDocument,
    serverContext,
    selectedDictionaryId,
  };
}
