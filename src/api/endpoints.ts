import api from "./client";
import type {
  CreateDictionaryPayload,
  CreateExamplePayload,
  CreateLanguagePayload,
  CreateMeaningPayload,
  CreatePartOfSpeechPayload,
  CreatePermissionPayload,
  CreatePronunciationCategoryPayload,
  CreatePronunciationPayload,
  CreatePropertyCategoryPayload,
  CreatePropertyPayload,
  CreateRolePayload,
  CreateUserPayload,
  CreateWordPayload,
  DictionaryItem,
  ExampleItem,
  LanguageItem,
  MeaningItem,
  MessageResponse,
  PaginatedResponse,
  PartOfSpeechItem,
  PartOfSpeechPropertyCategory,
  PermissionItem,
  PronunciationCategoryItem,
  PronunciationItem,
  PropertyCategoryDetail,
  PropertyCategoryItem,
  PropertyItem,
  RoleDetail,
  RoleItem,
  UpdateDictionaryPayload,
  UpdateExamplePayload,
  UpdateLanguagePayload,
  UpdateMeaningPayload,
  UpdatePartOfSpeechPayload,
  UpdatePermissionPayload,
  UpdatePronunciationCategoryPayload,
  UpdatePronunciationPayload,
  UpdatePropertyCategoryPayload,
  UpdatePropertyPayload,
  UpdateRolePayload,
  UpdateUserPayload,
  UpdateWordPayload,
  UserItem,
  UserProfile,
  WordDetail,
  WordListItem,
} from "../types/api";

// Auth
export const authApi = {
  signIn: (login: string, password: string) =>
    api
      .post<{ permissions: string[] }>("/auth/sign-in", { login, password })
      .then((r) => r.data),
  signOut: () => api.post<MessageResponse>("/auth/sign-out").then((r) => r.data),
  me: (signal?: AbortSignal) =>
    api.get<UserProfile>("/auth/me", { signal }).then((r) => r.data),
};

// Languages
export const languagesApi = {
  getAll: (signal?: AbortSignal) =>
    api.get<LanguageItem[]>("/languages", { signal }).then((r) => r.data),
  getOne: (id: number, signal?: AbortSignal) =>
    api.get<LanguageItem>(`/languages/${id}`, { signal }).then((r) => r.data),
  create: (payload: CreateLanguagePayload) =>
    api.post<LanguageItem>("/languages", payload).then((r) => r.data),
  update: (id: number, payload: UpdateLanguagePayload) =>
    api.patch<LanguageItem>(`/languages/${id}`, payload).then((r) => r.data),
  remove: (id: number) =>
    api.delete<MessageResponse>(`/languages/${id}`).then((r) => r.data),
};

/**
 * Fallback helper: agar /languages endpointi xato qaytarsa, lug'atlardagi tillardan foydalanadi.
 */
export async function getLanguagesWithFallback(
  signal?: AbortSignal,
): Promise<{ items: LanguageItem[]; fromFallback: boolean }> {
  try {
    const items = await languagesApi.getAll(signal);
    return { items, fromFallback: false };
  } catch (err) {
    if (signal?.aborted) throw err;
    try {
      const dictionaries = await dictionariesApi.getAll(undefined, signal);
      const map = new Map<number, LanguageItem>();
      for (const dict of dictionaries) {
        if (dict.sourceLanguage && !map.has(dict.sourceLanguage.id)) {
          map.set(dict.sourceLanguage.id, {
            id: dict.sourceLanguage.id,
            title: dict.sourceLanguage.title,
            nativeTitle: dict.sourceLanguage.title,
            shortCode: dict.sourceLanguage.shortCode,
            isRtl: false,
          });
        }
        if (dict.targetLanguage && !map.has(dict.targetLanguage.id)) {
          map.set(dict.targetLanguage.id, {
            id: dict.targetLanguage.id,
            title: dict.targetLanguage.title,
            nativeTitle: dict.targetLanguage.title,
            shortCode: dict.targetLanguage.shortCode,
            isRtl: false,
          });
        }
      }
      if (map.size > 0) {
        return {
          items: Array.from(map.values()).sort((a, b) => a.id - b.id),
          fromFallback: true,
        };
      }
    } catch {
      // fallback ham ishlamasa asl xatoni qaytaramiz
    }
    throw err;
  }
}

// Parts of Speech
export const partsOfSpeechApi = {
  getAll: (params?: { languageId?: number }, signal?: AbortSignal) =>
    api
      .get<PartOfSpeechItem[]>("/partofspeach", { params, signal })
      .then((r) => r.data),
  getOne: (id: number, signal?: AbortSignal) =>
    api.get<PartOfSpeechItem>(`/partofspeach/${id}`, { signal }).then((r) => r.data),
  create: (payload: CreatePartOfSpeechPayload) =>
    api.post<PartOfSpeechItem>("/partofspeach", payload).then((r) => r.data),
  update: (id: number, payload: UpdatePartOfSpeechPayload) =>
    api.patch<PartOfSpeechItem>(`/partofspeach/${id}`, payload).then((r) => r.data),
  remove: (id: number) =>
    api.delete<MessageResponse>(`/partofspeach/${id}`).then((r) => r.data),
  getPropertyCategories: (id: number, signal?: AbortSignal) =>
    api
      .get<PartOfSpeechPropertyCategory[]>(
        `/partofspeach/${id}/property-categories`,
        { signal },
      )
      .then((r) => r.data),
  setPropertyCategories: (id: number, propertyCategoryIds: number[]) =>
    api
      .put<PartOfSpeechPropertyCategory[]>(
        `/partofspeach/${id}/property-categories`,
        { propertyCategoryIds },
      )
      .then((r) => r.data),
};

// Property Categories
export const propertyCategoriesApi = {
  getAll: (params?: { languageId?: number }, signal?: AbortSignal) =>
    api
      .get<PropertyCategoryItem[]>("/propertycategory", { params, signal })
      .then((r) => r.data),
  getOne: (id: number, signal?: AbortSignal) =>
    api
      .get<PropertyCategoryDetail>(`/propertycategory/${id}`, { signal })
      .then((r) => r.data),
  create: (payload: CreatePropertyCategoryPayload) =>
    api
      .post<PropertyCategoryItem>("/propertycategory", payload)
      .then((r) => r.data),
  update: (id: number, payload: UpdatePropertyCategoryPayload) =>
    api
      .patch<PropertyCategoryItem>(`/propertycategory/${id}`, payload)
      .then((r) => r.data),
  remove: (id: number) =>
    api.delete<MessageResponse>(`/propertycategory/${id}`).then((r) => r.data),
};

// Properties
export const propertiesApi = {
  getAll: (
    params?: { categoryId?: number; languageId?: number },
    signal?: AbortSignal,
  ) =>
    api
      .get<PropertyItem[]>("/properties", { params, signal })
      .then((r) => r.data),
  create: (payload: CreatePropertyPayload) =>
    api.post<PropertyItem>("/properties", payload).then((r) => r.data),
  update: (id: number, payload: UpdatePropertyPayload) =>
    api.patch<PropertyItem>(`/properties/${id}`, payload).then((r) => r.data),
  remove: (id: number) =>
    api.delete<MessageResponse>(`/properties/${id}`).then((r) => r.data),
};

// Pronunciation Categories
export const pronunciationCategoriesApi = {
  getAll: (params?: { languageId?: number }, signal?: AbortSignal) =>
    api
      .get<PronunciationCategoryItem[]>("/pronunciationcategory", {
        params,
        signal,
      })
      .then((r) => r.data),
  create: (payload: CreatePronunciationCategoryPayload) =>
    api
      .post<PronunciationCategoryItem>("/pronunciationcategory", payload)
      .then((r) => r.data),
  update: (id: number, payload: UpdatePronunciationCategoryPayload) =>
    api
      .patch<PronunciationCategoryItem>(`/pronunciationcategory/${id}`, payload)
      .then((r) => r.data),
  remove: (id: number) =>
    api
      .delete<MessageResponse>(`/pronunciationcategory/${id}`)
      .then((r) => r.data),
};

// Dictionaries
export const dictionariesApi = {
  getAll: (
    params?: {
      search?: string;
      sourceLanguageId?: number;
      targetLanguageId?: number;
      isActive?: boolean;
    },
    signal?: AbortSignal,
  ) =>
    api
      .get<DictionaryItem[]>("/dictionaries", { params, signal })
      .then((r) => r.data),
  getOne: (id: number, signal?: AbortSignal) =>
    api.get<DictionaryItem>(`/dictionaries/${id}`, { signal }).then((r) => r.data),
  create: (payload: CreateDictionaryPayload) =>
    api.post<DictionaryItem>("/dictionaries", payload).then((r) => r.data),
  update: (id: number, payload: UpdateDictionaryPayload) =>
    api
      .patch<DictionaryItem>(`/dictionaries/${id}`, payload)
      .then((r) => r.data),
  recount: (id: number) =>
    api
      .patch<DictionaryItem>(`/dictionaries/${id}/recount`)
      .then((r) => r.data),
  remove: (id: number, force?: boolean) =>
    api
      .delete<MessageResponse>(`/dictionaries/${id}`, {
        params: force ? { force: true } : undefined,
      })
      .then((r) => r.data),
};

// Words
export const wordsApi = {
  getAll: (
    params?: {
      search?: string;
      dictionaryId?: number;
      partOfSpeechId?: number;
      page?: number;
      limit?: number;
    },
    signal?: AbortSignal,
  ) =>
    api
      .get<PaginatedResponse<WordListItem>>("/words", { params, signal })
      .then((r) => r.data),
  getOne: (id: number, signal?: AbortSignal) =>
    api.get<WordDetail>(`/words/${id}`, { signal }).then((r) => r.data),
  create: (payload: CreateWordPayload) =>
    api.post<WordListItem>("/words", payload).then((r) => r.data),
  update: (id: number, payload: UpdateWordPayload) =>
    api.patch<WordListItem>(`/words/${id}`, payload).then((r) => r.data),
  remove: (id: number) =>
    api.delete<MessageResponse>(`/words/${id}`).then((r) => r.data),
};

// Meanings
export const meaningsApi = {
  create: (payload: CreateMeaningPayload) =>
    api.post<MeaningItem>("/meanings", payload).then((r) => r.data),
  update: (id: number, payload: UpdateMeaningPayload) =>
    api.patch<MeaningItem>(`/meanings/${id}`, payload).then((r) => r.data),
  remove: (id: number) =>
    api.delete<MessageResponse>(`/meanings/${id}`).then((r) => r.data),
};

// Examples
export const examplesApi = {
  create: (payload: CreateExamplePayload) =>
    api.post<ExampleItem>("/examples", payload).then((r) => r.data),
  update: (id: number, payload: UpdateExamplePayload) =>
    api.patch<ExampleItem>(`/examples/${id}`, payload).then((r) => r.data),
  remove: (id: number) =>
    api.delete<MessageResponse>(`/examples/${id}`).then((r) => r.data),
};

// Pronunciations
export const pronunciationsApi = {
  create: (payload: CreatePronunciationPayload) =>
    api.post<PronunciationItem>("/pronunciations", payload).then((r) => r.data),
  update: (id: number, payload: UpdatePronunciationPayload) =>
    api
      .patch<PronunciationItem>(`/pronunciations/${id}`, payload)
      .then((r) => r.data),
  remove: (id: number) =>
    api.delete<MessageResponse>(`/pronunciations/${id}`).then((r) => r.data),
};

// Users
export const usersApi = {
  getAll: (
    params?: { search?: string; roleId?: number; page?: number; limit?: number },
    signal?: AbortSignal,
  ) =>
    api
      .get<PaginatedResponse<UserItem>>("/users", { params, signal })
      .then((r) => r.data),
  getOne: (id: number, signal?: AbortSignal) =>
    api.get<UserItem>(`/users/${id}`, { signal }).then((r) => r.data),
  create: (payload: CreateUserPayload) =>
    api.post<UserItem>("/users", payload).then((r) => r.data),
  update: (id: number, payload: UpdateUserPayload) =>
    api.patch<UserItem>(`/users/${id}`, payload).then((r) => r.data),
  remove: (id: number) =>
    api.delete<MessageResponse>(`/users/${id}`).then((r) => r.data),
  assignRoles: (id: number, roleIds: number[]) =>
    api.put<UserItem>(`/users/${id}/roles`, { roleIds }).then((r) => r.data),
};

// Roles
export const rolesApi = {
  getAll: (signal?: AbortSignal) =>
    api.get<RoleItem[]>("/roles", { signal }).then((r) => r.data),
  getOne: (id: number, signal?: AbortSignal) =>
    api.get<RoleDetail>(`/roles/${id}`, { signal }).then((r) => r.data),
  create: (payload: CreateRolePayload) =>
    api.post<RoleItem>("/roles", payload).then((r) => r.data),
  update: (id: number, payload: UpdateRolePayload) =>
    api.patch<RoleItem>(`/roles/${id}`, payload).then((r) => r.data),
  remove: (id: number) =>
    api.delete<MessageResponse>(`/roles/${id}`).then((r) => r.data),
  setPermissions: (id: number, permissionIds: number[]) =>
    api
      .put<RoleDetail>(`/roles/${id}/permissions`, { permissionIds })
      .then((r) => r.data),
};

// Permissions
export const permissionsApi = {
  getAll: (signal?: AbortSignal) =>
    api.get<PermissionItem[]>("/permissions", { signal }).then((r) => r.data),
  create: (payload: CreatePermissionPayload) =>
    api.post<PermissionItem>("/permissions", payload).then((r) => r.data),
  update: (id: number, payload: UpdatePermissionPayload) =>
    api.patch<PermissionItem>(`/permissions/${id}`, payload).then((r) => r.data),
  remove: (id: number) =>
    api.delete<MessageResponse>(`/permissions/${id}`).then((r) => r.data),
};
