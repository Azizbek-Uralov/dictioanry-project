export const IMPORTABLE_CREATE_PERMISSIONS = [
  "language:create",
  "part-of-speech:create",
  "property-category:create",
  "property:create",
  "pronunciation-category:create",
  "dictionary:create",
  "word:create",
  "meaning:create",
  "example:create",
  "pronunciation:create",
] as const;

export const ADMIN_SECTION_GET_ALL_PERMISSIONS = [
  "user:get-all",
  "role:get-all",
  "permission:get-all",
  "language:get-all",
  "part-of-speech:get-all",
  "property-category:get-all",
  "pronunciation-category:get-all",
  "dictionary:get-all",
  "word:get-all",
] as const;

export function hasAnyImportPermission(permissions: string[]): boolean {
  return IMPORTABLE_CREATE_PERMISSIONS.some((p) => permissions.includes(p));
}

export function hasAnyAdminGetAllPermission(permissions: string[]): boolean {
  return permissions.some((p) => p.endsWith(":get-all"));
}
