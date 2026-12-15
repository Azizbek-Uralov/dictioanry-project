import type { ImportExecutionResult } from "./execute";
import type { ImportDocument } from "./schema/document";

export function downloadJsonFile(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function todayStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

export function downloadImportReport(result: ImportExecutionResult) {
  const payload = {
    generatedAt: new Date().toISOString(),
    status: result.cancelled ? "partial_cancelled" : "completed",
    elapsedMs: result.elapsedMs,
    totalUnits: result.totalUnits,
    completedUnits: result.completedUnits,
    sections: result.sectionStats,
    notes: result.notes,
    failures: result.failures,
  };
  downloadJsonFile(`import-report-${todayStamp()}.json`, payload);
}

export function hasFailedDocumentItems(doc: ImportDocument): boolean {
  return Boolean(
    doc.languages?.length ||
      doc.partsOfSpeech?.length ||
      doc.propertyCategories?.length ||
      doc.pronunciationCategories?.length ||
      doc.dictionaries?.length ||
      doc.words?.length,
  );
}

export function downloadRetryDocument(doc: ImportDocument) {
  downloadJsonFile(`import-errors-${todayStamp()}.json`, doc);
}
