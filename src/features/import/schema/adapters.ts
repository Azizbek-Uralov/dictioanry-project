import type { ImportScope } from "../types";
import type { ImportDocument, ImportSectionKey } from "./document";

export interface ImportAdapterMeta {
  key: ImportSectionKey;
  label: string;
  requiredCreatePermission: string;
  allowedFields: readonly string[];
  sampleItems: unknown[];
}

export const IMPORT_ADAPTERS: Record<ImportSectionKey, ImportAdapterMeta> = {
  languages: {
    key: "languages",
    label: "Tillar",
    requiredCreatePermission: "language:create",
    allowedFields: ["title", "nativeTitle", "shortCode", "isRtl"],
    sampleItems: [
      {
        title: "French",
        nativeTitle: "Français",
        shortCode: "fr",
        isRtl: false,
      },
      {
        title: "German",
        nativeTitle: "Deutsch",
        shortCode: "de",
        isRtl: false,
      },
    ],
  },
  partsOfSpeech: {
    key: "partsOfSpeech",
    label: "So'z turkumlari",
    requiredCreatePermission: "part-of-speech:create",
    allowedFields: ["language", "title", "shortTitle", "description", "position"],
    sampleItems: [
      {
        language: "en",
        title: "Preposition",
        shortTitle: "prep.",
        description: "Shows relation between noun and other words.",
        position: 5,
      },
      {
        language: "en",
        title: "Pronoun",
        shortTitle: "pron.",
        description: "Replaces a noun.",
        position: 6,
      },
    ],
  },
  propertyCategories: {
    key: "propertyCategories",
    label: "Property kategoriyalari",
    requiredCreatePermission: "property-category:create",
    allowedFields: [
      "language",
      "title",
      "description",
      "isMutuallyExclusive",
      "position",
      "partsOfSpeech",
      "properties",
    ],
    sampleItems: [
      {
        language: "en",
        title: "Countability",
        description: "Whether a noun can be counted",
        isMutuallyExclusive: true,
        position: 3,
        partsOfSpeech: ["Noun"],
        properties: [
          { value: "countable", position: 1 },
          { value: "uncountable", position: 2 },
        ],
      },
    ],
  },
  pronunciationCategories: {
    key: "pronunciationCategories",
    label: "Talaffuz kategoriyalari",
    requiredCreatePermission: "pronunciation-category:create",
    allowedFields: ["language", "title", "description", "position"],
    sampleItems: [
      {
        language: "en",
        title: "Australian",
        description: "Australian English pronunciation",
        position: 4,
      },
    ],
  },
  dictionaries: {
    key: "dictionaries",
    label: "Lug'atlar",
    requiredCreatePermission: "dictionary:create",
    allowedFields: [
      "title",
      "description",
      "sourceLanguage",
      "targetLanguage",
      "isActive",
    ],
    sampleItems: [
      {
        title: "English–Uzbek Academic",
        description: "Akademik lug'at",
        sourceLanguage: "en",
        targetLanguage: "uz",
        isActive: true,
      },
    ],
  },
  words: {
    key: "words",
    label: "So'zlar",
    requiredCreatePermission: "word:create",
    allowedFields: [
      "dictionary",
      "sourceLanguage",
      "targetLanguage",
      "value",
      "partOfSpeech",
      "pronunciations",
      "meanings",
    ],
    sampleItems: [
      {
        dictionary: "English–Uzbek",
        value: "algorithm",
        partOfSpeech: "Noun",
        pronunciations: [
          { category: "IPA", value: "/ˈæl.ɡə.rɪ.ðəm/", audio: null },
          { category: "British", value: "AL-guh-ri-thuhm", audio: null },
        ],
        meanings: [
          {
            shortValue: "algoritm",
            value: "Muammoni yechish uchun aniq ketma-ket qoidalar majmui.",
            notes: "Informatika va matematika atamasi",
            cefrLevel: "b2",
            position: 1,
            examples: [
              {
                value: "This search algorithm runs in logarithmic time.",
                usage: "formal",
              },
            ],
          },
          {
            shortValue: "hisoblash tartibi",
            value: "Kompyuter dasturida bajariladigan amallar tartibi.",
            cefrLevel: "c1",
            position: 2,
            examples: [
              {
                value: "We improved the sorting algorithm yesterday.",
                usage: "neutral",
              },
            ],
          },
        ],
      },
      {
        dictionary: "English–Uzbek",
        value: "library",
        partOfSpeech: "Noun",
        pronunciations: [{ category: "IPA", value: "/ˈlaɪ.brər.i/", audio: null }],
        meanings: [
          {
            shortValue: "kutubxona",
            value: "Kitoblar va manbalar saqlanadigan muassasa.",
            cefrLevel: "a1",
            examples: [
              { value: "She studies at the university library.", usage: "neutral" },
            ],
          },
        ],
      },
    ],
  },
};

export const SECTION_ORDER: ImportSectionKey[] = [
  "languages",
  "partsOfSpeech",
  "propertyCategories",
  "pronunciationCategories",
  "dictionaries",
  "words",
];

export function generateTemplateDocument(scope: ImportScope): ImportDocument {
  if (scope === "bundle") {
    return {
      version: 1,
      languages: IMPORT_ADAPTERS.languages.sampleItems as ImportDocument["languages"],
      partsOfSpeech: IMPORT_ADAPTERS.partsOfSpeech
        .sampleItems as ImportDocument["partsOfSpeech"],
      propertyCategories: IMPORT_ADAPTERS.propertyCategories
        .sampleItems as ImportDocument["propertyCategories"],
      pronunciationCategories: IMPORT_ADAPTERS.pronunciationCategories
        .sampleItems as ImportDocument["pronunciationCategories"],
      dictionaries: IMPORT_ADAPTERS.dictionaries
        .sampleItems as ImportDocument["dictionaries"],
      words: IMPORT_ADAPTERS.words.sampleItems as ImportDocument["words"],
    };
  }

  return {
    version: 1,
    [scope]: IMPORT_ADAPTERS[scope].sampleItems,
  };
}
