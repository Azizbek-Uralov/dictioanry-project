export type ImportScope =
  | "bundle"
  | "languages"
  | "partsOfSpeech"
  | "propertyCategories"
  | "pronunciationCategories"
  | "dictionaries"
  | "words";

export interface ImportModalProps {
  open: boolean;
  onClose: () => void;
  scope: ImportScope;
  defaultDictionaryId?: number;
  onSuccess?: () => void;
}
