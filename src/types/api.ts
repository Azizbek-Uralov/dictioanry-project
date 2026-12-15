export type Gender = "male" | "female";
export type CefrLevel = "a1" | "a2" | "b1" | "b2" | "c1" | "c2";

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: PaginationMeta;
}

export interface MessageResponse {
  message?: string;
  mesage?: string;
}

export interface RoleSummary {
  id: number;
  title: string;
}

export interface UserProfile {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  profileImage: string;
  gender: Gender;
  birthDate: string;
  phoneNumber: string;
  roles: RoleSummary[];
  permissions: string[];
}

export interface UserItem {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  profileImage: string;
  gender: Gender;
  birthDate: string;
  phoneNumber: string;
  roles: RoleSummary[];
}

export interface CreateUserPayload {
  username: string;
  firstName: string;
  lastName: string;
  profileImage?: string;
  gender: Gender;
  birthDate: string;
  password: string;
  phoneNumber: string;
}

export type UpdateUserPayload = Partial<CreateUserPayload>;

export interface RoleItem {
  id: number;
  title: string;
  description: string | null;
}

export interface PermissionItem {
  id: number;
  resource: string;
  action: string;
  description: string | null;
}

export interface RoleDetail extends RoleItem {
  permissions: PermissionItem[];
}

export interface CreateRolePayload {
  title: string;
  description?: string;
}

export type UpdateRolePayload = Partial<CreateRolePayload>;

export interface CreatePermissionPayload {
  resource: string;
  action: string;
  description?: string;
}

export type UpdatePermissionPayload = Partial<CreatePermissionPayload>;

export interface LanguageItem {
  id: number;
  title: string;
  nativeTitle: string;
  shortCode: string;
  isRtl: boolean;
}

export interface CreateLanguagePayload {
  title: string;
  nativeTitle: string;
  shortCode: string;
  isRtl: boolean;
}

export type UpdateLanguagePayload = Partial<CreateLanguagePayload>;

export interface PartOfSpeechItem {
  id: number;
  languageId: number;
  title: string;
  shortTitle: string | null;
  description: string | null;
  position: number;
}

export interface CreatePartOfSpeechPayload {
  languageId: number;
  title: string;
  shortTitle?: string;
  description?: string;
  position?: number;
}

export type UpdatePartOfSpeechPayload = Partial<CreatePartOfSpeechPayload>;

export interface PropertyItem {
  id: number;
  categoryId: number;
  value: string;
  description: string | null;
  position: number;
}

export interface CreatePropertyPayload {
  categoryId: number;
  value: string;
  description?: string;
  position?: number;
}

export type UpdatePropertyPayload = Partial<CreatePropertyPayload>;

export interface PropertyCategoryItem {
  id: number;
  languageId: number;
  title: string;
  description: string | null;
  isMutuallyExclusive: boolean;
  position: number;
  _count?: { properties: number };
}

export interface PropertyCategoryDetail {
  id: number;
  languageId: number;
  title: string;
  description: string | null;
  isMutuallyExclusive: boolean;
  position: number;
  language: { id: number; title: string; shortCode: string };
  properties: PropertyItem[];
  partsOfSpeech: { id: number; title: string; shortTitle: string | null }[];
}

export interface CreatePropertyCategoryPayload {
  languageId: number;
  title: string;
  description?: string;
  isMutuallyExclusive?: boolean;
  position?: number;
}

export type UpdatePropertyCategoryPayload = Partial<CreatePropertyCategoryPayload>;

export interface PartOfSpeechPropertyCategory extends PropertyCategoryItem {
  properties: PropertyItem[];
}

export interface PronunciationCategoryItem {
  id: number;
  languageId: number;
  title: string;
  description: string | null;
  position: number;
}

export interface CreatePronunciationCategoryPayload {
  languageId: number;
  title: string;
  description?: string;
  position?: number;
}

export type UpdatePronunciationCategoryPayload = Partial<CreatePronunciationCategoryPayload>;

export interface LanguageSummary {
  id: number;
  title: string;
  shortCode: string;
}

export interface DictionaryItem {
  id: number;
  title: string;
  description: string | null;
  sourceLanguageId: number;
  targetLanguageId: number;
  wordCount: number;
  isActive: boolean;
  sourceLanguage: LanguageSummary;
  targetLanguage: LanguageSummary;
}

export interface CreateDictionaryPayload {
  title: string;
  description?: string;
  sourceLanguageId: number;
  targetLanguageId: number;
  isActive?: boolean;
}

export type UpdateDictionaryPayload = Partial<CreateDictionaryPayload>;

export interface WordListItem {
  id: number;
  dictionaryId: number;
  partOfSpeechId: number;
  value: string;
  normalizedValue: string;
  partOfSpeech: { id: number; title: string; shortTitle: string | null };
  _count: { meanings: number };
}

export interface ExampleItem {
  id: number;
  meaningId: number;
  value: string;
  usage: string;
}

export interface MeaningItem {
  id: number;
  wordId: number;
  shortValue: string | null;
  value: string;
  normalizedValue: string | null;
  notes: string | null;
  cefrLevel: CefrLevel | null;
  position: number;
  examples: ExampleItem[];
}

export interface PronunciationItem {
  id: number;
  wordId: number;
  categoryId: number;
  value: string;
  audio: string | null;
  category: { id: number; title: string };
}

export interface WordDetail {
  id: number;
  dictionaryId: number;
  partOfSpeechId: number;
  value: string;
  normalizedValue: string;
  dictionary: {
    id: number;
    title: string;
    sourceLanguageId: number;
    targetLanguageId: number;
  };
  partOfSpeech: { id: number; title: string; shortTitle: string | null };
  meanings: MeaningItem[];
  pronunciations: PronunciationItem[];
}

export interface CreateWordPayload {
  dictionaryId: number;
  partOfSpeechId: number;
  value: string;
}

export interface UpdateWordPayload {
  partOfSpeechId?: number;
  value?: string;
}

export interface CreateMeaningPayload {
  wordId: number;
  shortValue?: string;
  value: string;
  notes?: string;
  cefrLevel?: CefrLevel;
  position?: number;
}

export type UpdateMeaningPayload = Partial<Omit<CreateMeaningPayload, "wordId">>;

export interface CreateExamplePayload {
  meaningId: number;
  value: string;
  usage: string;
}

export type UpdateExamplePayload = Partial<Omit<CreateExamplePayload, "meaningId">>;

export interface CreatePronunciationPayload {
  wordId: number;
  categoryId: number;
  value: string;
  audio?: string;
}

export type UpdatePronunciationPayload = Partial<Omit<CreatePronunciationPayload, "wordId">>;

export interface ApiErrorBody {
  message?: string | string[];
  error?: string;
  statusCode?: number;
}
