import type { ImportDocument } from "../schema/document";
import type { ImportScope } from "../types";

export class ImportParseError extends Error {
  readonly location?: string;

  constructor(message: string, location?: string) {
    super(message);
    this.name = "ImportParseError";
    this.location = location;
  }
}

export interface ImportParseResult {
  document: ImportDocument;
  warnings: string[];
}

export interface ImportParser {
  id: string;
  label: string;
  accept: string;
  extensions: readonly string[];
  parse: (
    file: File,
    options?: { scope?: ImportScope },
  ) => Promise<ImportParseResult>;
}
