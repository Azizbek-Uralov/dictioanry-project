import { parseJsonFile } from "./json";
import type { ImportParser } from "./types";

export const PARSER_REGISTRY: ImportParser[] = [
  {
    id: "json",
    label: "JSON (.json)",
    accept: ".json,application/json",
    extensions: [".json"],
    parse: parseJsonFile,
  },
];

export function findParserForFile(file: File): ImportParser | undefined {
  const lower = file.name.toLowerCase();
  return PARSER_REGISTRY.find((parser) =>
    parser.extensions.some((ext) => lower.endsWith(ext)),
  );
}
