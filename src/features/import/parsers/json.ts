import { SECTION_ORDER } from "../schema/adapters";
import type { ImportDocument } from "../schema/document";
import type { ImportScope } from "../types";
import { ImportParseError, type ImportParseResult } from "./types";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function sanitizeJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sanitizeJsonValue);
  }
  if (value !== null && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      clean[key] = sanitizeJsonValue(val);
    }
    return clean;
  }
  return value;
}

function extractSyntaxPosition(text: string, errMessage: string): string | undefined {
  const posMatch = errMessage.match(/position\s+(\d+)/i);
  if (posMatch) {
    const pos = Number(posMatch[1]);
    if (Number.isFinite(pos) && pos >= 0) {
      const slice = text.slice(0, pos);
      const lines = slice.split("\n");
      const line = lines.length;
      const col = (lines[lines.length - 1]?.length ?? 0) + 1;
      return `${line}-qator, ${col}-ustun`;
    }
  }
  const lineColMatch = errMessage.match(/line\s+(\d+)\s+column\s+(\d+)/i);
  if (lineColMatch) {
    return `${lineColMatch[1]}-qator, ${lineColMatch[2]}-ustun`;
  }
  return undefined;
}

export async function parseJsonFile(
  file: File,
  options?: { scope?: ImportScope },
): Promise<ImportParseResult> {
  const scope = options?.scope ?? "bundle";

  if (!file.name.toLowerCase().endsWith(".json")) {
    throw new ImportParseError("Faqat .json kengaytmali fayl qabul qilinadi.");
  }

  if (file.size === 0) {
    throw new ImportParseError("Fayl bo'sh.");
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new ImportParseError("Fayl hajmi 5 MB dan oshmasligi kerak.");
  }

  const buffer = await file.arrayBuffer();
  let text: string;
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    text = decoder.decode(buffer);
  } catch {
    throw new ImportParseError("Fayl UTF-8 kodlashda bo'lishi shart.");
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(text);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "JSON sintaksisi xato";
    const location = extractSyntaxPosition(text, msg);
    throw new ImportParseError(
      location
        ? `JSON sintaksisi noto'g'ri (${location}): ${msg}`
        : `JSON sintaksisi noto'g'ri: ${msg}`,
      location,
    );
  }

  const sanitized = sanitizeJsonValue(parsedRaw);
  const warnings: string[] = [];

  if (Array.isArray(sanitized)) {
    if (scope === "bundle") {
      throw new ImportParseError(
        "Umumiy import sahifasida JSON fayl ildizi obyekt ({ ... }) bo'lishi kerak.",
      );
    }
    return {
      document: {
        version: 1,
        [scope]: sanitized,
      } as ImportDocument,
      warnings,
    };
  }

  if (!sanitized || typeof sanitized !== "object") {
    throw new ImportParseError("JSON fayl obyekt shaklida bo'lishi kerak.");
  }

  const record = sanitized as Record<string, unknown>;
  const allowedTopKeys = new Set<string>(["version", ...SECTION_ORDER]);
  for (const key of Object.keys(record)) {
    if (!allowedTopKeys.has(key)) {
      warnings.push(`Noma'lum yuqori darajadagi kalit e'tiborsiz qoldirildi: "${key}"`);
    }
  }

  return {
    document: record as unknown as ImportDocument,
    warnings,
  };
}
