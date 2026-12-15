import type { CefrLevel } from "../../../types/api";

export type ImportSectionKey =
  | "languages"
  | "partsOfSpeech"
  | "propertyCategories"
  | "pronunciationCategories"
  | "dictionaries"
  | "words";

export interface ImportLanguageInput {
  title: string;
  nativeTitle: string;
  shortCode: string;
  isRtl?: boolean;
}

export interface ImportPartOfSpeechInput {
  language: string;
  title: string;
  shortTitle?: string | null;
  description?: string | null;
  position?: number | null;
}

export interface ImportPropertyInput {
  value: string;
  description?: string | null;
  position?: number | null;
}

export interface ImportPropertyCategoryInput {
  language: string;
  title: string;
  description?: string | null;
  isMutuallyExclusive?: boolean;
  position?: number | null;
  partsOfSpeech?: string[];
  properties?: ImportPropertyInput[];
}

export interface ImportPronunciationCategoryInput {
  language: string;
  title: string;
  description?: string | null;
  position?: number | null;
}

export interface ImportDictionaryInput {
  title: string;
  description?: string | null;
  sourceLanguage: string;
  targetLanguage: string;
  isActive?: boolean;
}

export interface ImportPronunciationInput {
  category: string;
  value: string;
  audio?: string | null;
}

export interface ImportExampleInput {
  value: string;
  usage: string;
}

export interface ImportMeaningInput {
  shortValue?: string | null;
  value: string;
  notes?: string | null;
  cefrLevel?: CefrLevel | string | null;
  position?: number | null;
  examples?: ImportExampleInput[];
}

export interface ImportWordInput {
  dictionary?: string;
  sourceLanguage?: string;
  targetLanguage?: string;
  value: string;
  partOfSpeech: string;
  pronunciations?: ImportPronunciationInput[];
  meanings?: ImportMeaningInput[];
}

export interface ImportDocument {
  version?: number;
  languages?: ImportLanguageInput[];
  partsOfSpeech?: ImportPartOfSpeechInput[];
  propertyCategories?: ImportPropertyCategoryInput[];
  pronunciationCategories?: ImportPronunciationCategoryInput[];
  dictionaries?: ImportDictionaryInput[];
  words?: ImportWordInput[];
}
