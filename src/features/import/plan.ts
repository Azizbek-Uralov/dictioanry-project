import { SECTION_ORDER } from "./schema/adapters";
import type { ImportDocument, ImportSectionKey } from "./schema/document";

export interface ExecutionSectionPlan {
  section: ImportSectionKey;
  count: number;
}

export interface ExecutionPlan {
  sections: ExecutionSectionPlan[];
  totalUnits: number;
}

export function buildExecutionPlan(document: ImportDocument): ExecutionPlan {
  const sections: ExecutionSectionPlan[] = [];
  let totalUnits = 0;

  for (const section of SECTION_ORDER) {
    const items = document[section];
    if (items && items.length > 0) {
      sections.push({ section, count: items.length });
      totalUnits += items.length;
    }
  }

  return { sections, totalUnits };
}
