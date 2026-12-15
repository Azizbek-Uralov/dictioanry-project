import { useEffect, useRef, useState } from "react";
import { extractApiErrorMessage } from "../../../api/client";
import { dictionariesApi } from "../../../api/endpoints";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { FileDropzone } from "../../../components/ui/FileDropzone";
import { FormField, Select } from "../../../components/ui/FormField";
import { ProgressBar } from "../../../components/ui/ProgressBar";
import { useAuth } from "../../../context/auth-context";
import type { DictionaryItem } from "../../../types/api";
import {
  executeImportPlan,
  type ExecutionProgress,
  type ImportExecutionResult,
} from "../execute";
import { findParserForFile, PARSER_REGISTRY } from "../parsers";
import { ImportParseError } from "../parsers/types";
import {
  downloadImportReport,
  downloadJsonFile,
  downloadRetryDocument,
  hasFailedDocumentItems,
} from "../report";
import {
  generateTemplateDocument,
  IMPORT_ADAPTERS,
  SECTION_ORDER,
} from "../schema/adapters";
import type { ImportScope } from "../types";
import { validateImportDocument, type ValidationResult } from "../validate";

interface ImportWizardProps {
  scope: ImportScope;
  defaultDictionaryId?: number;
  onSuccess?: () => void;
  onClose?: () => void;
}

type WizardStep = 1 | 2 | 3 | 4;

const STEP_LABELS: { step: WizardStep; title: string }[] = [
  { step: 1, title: "1. Fayl" },
  { step: 2, title: "2. Tekshiruv" },
  { step: 3, title: "3. Yuklash" },
  { step: 4, title: "4. Natija" },
];

export function ImportWizard({
  scope,
  defaultDictionaryId,
  onSuccess,
  onClose,
}: ImportWizardProps) {
  const { permissions, can } = useAuth();
  const [step, setStep] = useState<WizardStep>(1);

  const [parserId, setParserId] = useState<string>(
    PARSER_REGISTRY[0]?.id ?? "json",
  );
  const [file, setFile] = useState<File | null>(null);
  const [showFormatHelp, setShowFormatHelp] = useState(false);

  const [dictionaries, setDictionaries] = useState<DictionaryItem[]>([]);
  const [selectedDictionaryId, setSelectedDictionaryId] = useState<string>(
    defaultDictionaryId ? String(defaultDictionaryId) : "",
  );

  const [parseError, setParseError] = useState("");
  const [validating, setValidating] = useState(false);
  const [validation, setValidation] = useState<ValidationResult | null>(null);

  const [progress, setProgress] = useState<ExecutionProgress | null>(null);
  const [result, setResult] = useState<ImportExecutionResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setSelectedDictionaryId(
      defaultDictionaryId ? String(defaultDictionaryId) : "",
    );
  }, [defaultDictionaryId]);

  useEffect(() => {
    if ((scope === "words" || scope === "bundle") && can("dictionary:get-all")) {
      const controller = new AbortController();
      dictionariesApi
        .getAll(undefined, controller.signal)
        .then((list) => {
          if (!controller.signal.aborted) setDictionaries(list);
        })
        .catch(() => {});
      return () => controller.abort();
    }
  }, [scope, can]);

  useEffect(() => {
    if (step !== 3) return;
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [step]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const activeParser =
    PARSER_REGISTRY.find((p) => p.id === parserId) ?? PARSER_REGISTRY[0];

  function handleDownloadTemplate() {
    const doc = generateTemplateDocument(scope);
    const filename =
      scope === "bundle" ? "bundle.example.json" : `${scope}.example.json`;
    downloadJsonFile(filename, doc);
  }

  async function handleValidate() {
    if (!file) {
      setParseError("Iltimos, avval faylni tanlang.");
      return;
    }

    const parser = findParserForFile(file) ?? activeParser;
    if (!parser) {
      setParseError("Qo'llab-quvvatlanadigan parser topilmadi.");
      return;
    }

    setValidating(true);
    setParseError("");

    try {
      const parsed = await parser.parse(file, { scope });
      const valResult = await validateImportDocument({
        document: parsed.document,
        initialWarnings: parsed.warnings,
        userPermissions: permissions,
        selectedDictionaryId: selectedDictionaryId
          ? Number(selectedDictionaryId)
          : undefined,
      });
      setValidation(valResult);
      setStep(2);
    } catch (err) {
      if (err instanceof ImportParseError) {
        setParseError(err.message);
      } else {
        setParseError(
          extractApiErrorMessage(err, "Faylni tekshirishda xatolik yuz berdi."),
        );
      }
    } finally {
      setValidating(false);
    }
  }

  async function handleExecute(onlyValid = false) {
    if (!validation) return;
    const docToRun = onlyValid
      ? validation.validDocument
      : validation.validDocument;

    const controller = new AbortController();
    abortRef.current = controller;
    setStep(3);
    setResult(null);

    try {
      const execResult = await executeImportPlan({
        document: docToRun,
        serverContext: validation.serverContext,
        selectedDictionaryId: validation.selectedDictionaryId,
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
      });
      setResult(execResult);
      setStep(4);
      if (
        execResult.sectionStats.some((s) => s.created > 0) &&
        onSuccess
      ) {
        onSuccess();
      }
    } catch (err) {
      setParseError(extractApiErrorMessage(err));
      setStep(2);
    } finally {
      abortRef.current = null;
    }
  }

  function handleReset() {
    setStep(1);
    setFile(null);
    setParseError("");
    setValidation(null);
    setProgress(null);
    setResult(null);
  }

  const scopeTitle =
    scope === "bundle" ? "Aralash JSON import" : IMPORT_ADAPTERS[scope].label;

  return (
    <div className="space-y-6">
      {/* Stepper */}
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STEP_LABELS.map((item) => {
          const isCurrent = item.step === step;
          const isDone = item.step < step;
          return (
            <li
              key={item.step}
              className={`rounded-[10px] border px-3 py-2 text-center text-xs font-semibold transition ${
                isCurrent
                  ? "border-[#2F55D4] bg-[#E0E7FF]/50 text-[#2F3FA8]"
                  : isDone
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]"
              }`}
            >
              {item.title}
            </li>
          );
        })}
      </ol>

      {/* STEP 1: FILE */}
      {step === 1 && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-[#0F172A]">
                {scopeTitle}
              </h3>
              <p className="text-xs text-[#475569]">
                {scope === "bundle"
                  ? "Til, turkum, kategoriya, lug'at va so'zlarni bitta JSON fayldan yuklang."
                  : "Faylda to'liq JSON obyekt yoki shu bo'lim elementlari massivi ([...]) bo'lishi mumkin."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={handleDownloadTemplate}>
                Namuna faylni yuklab olish
              </Button>
              <Button
                variant="ghost"
                onClick={() => setShowFormatHelp((prev) => !prev)}
              >
                {showFormatHelp ? "Formatni yopish" : "Format haqida"}
              </Button>
            </div>
          </div>

          {showFormatHelp && (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs leading-5 text-[#334155]">
              <p className="font-semibold text-[#0F172A]">
                Qo'llab-quvvatlanadigan tuzilma (v1):
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-4">
                <li>
                  Yuqori kalitlar:{" "}
                  <code>{SECTION_ORDER.join(", ")}</code>.
                </li>
                <li>
                  Bog'lanishlar ID bilan emas, nom yoki kod bilan ko'rsatiladi
                  (masalan <code>language: "en"</code>,{" "}
                  <code>partOfSpeech: "Noun"</code>,{" "}
                  <code>dictionary: "English–Uzbek"</code>).
                </li>
                <li>
                  Fayl hajmi 5 MB gacha, UTF-8 kodlashda, <code>.json</code>{" "}
                  kengaytmada bo'lishi shart.
                </li>
                <li>
                  Import atomar emas: mavjud yozuvlar (409) o'tkazib yuboriladi.
                </li>
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Fayl turi" htmlFor="import-format">
              <Select
                id="import-format"
                value={parserId}
                onChange={(e) => setParserId(e.target.value)}
              >
                {PARSER_REGISTRY.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </FormField>

            {(scope === "words" || scope === "bundle") &&
              dictionaries.length > 0 && (
                <FormField
                  label="Lug'at (ixtiyoriy, fayldagi dictionary dan ustun)"
                  htmlFor="import-dict-select"
                >
                  <Select
                    id="import-dict-select"
                    value={selectedDictionaryId}
                    onChange={(e) => setSelectedDictionaryId(e.target.value)}
                  >
                    <option value="">Fayl ichidagi nom bo'yicha</option>
                    {dictionaries.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title} ({d.sourceLanguage?.shortCode} →{" "}
                        {d.targetLanguage?.shortCode})
                      </option>
                    ))}
                  </Select>
                </FormField>
              )}
          </div>

          <FileDropzone
            accept={activeParser?.accept ?? ".json,application/json"}
            file={file}
            onFileSelect={(f) => {
              setFile(f);
              setParseError("");
            }}
          />

          {parseError && (
            <div
              role="alert"
              className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#B91C1C]"
            >
              {parseError}
            </div>
          )}

          <div className="flex justify-end gap-3 border-t border-[#E2E8F0] pt-4">
            {onClose && (
              <Button variant="secondary" onClick={onClose}>
                Bekor qilish
              </Button>
            )}
            <Button
              disabled={!file || validating}
              onClick={() => void handleValidate()}
            >
              {validating ? "Tekshirilmoqda..." : "Tekshirish"}
            </Button>
          </div>
        </div>
      )}

      {/* STEP 2: VALIDATE */}
      {step === 2 && validation && (
        <div className="space-y-5">
          {validation.blockedByPermissions && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-[#B91C1C]"
            >
              <p className="font-semibold">
                Import bloklandi: quyidagi ruxsatlar yetishmaydi:
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {validation.missingPermissions.map((perm) => (
                  <Badge key={perm} variant="red">
                    {perm}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Section summary table */}
          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-left">
              <thead className="bg-[#F8FAFC]">
                <tr>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Bo'lim
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Jami
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Yaroqli
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Xatolar
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Ogohlantirish
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] bg-white text-sm">
                {validation.sectionSummaries.map((s) => (
                  <tr key={s.section}>
                    <td className="px-4 py-3 font-medium text-[#0F172A]">
                      {s.label}
                    </td>
                    <td className="px-4 py-3">{s.total}</td>
                    <td className="px-4 py-3 text-emerald-700 font-medium">
                      {s.valid}
                    </td>
                    <td className="px-4 py-3 text-[#B91C1C] font-medium">
                      {s.errorCount}
                    </td>
                    <td className="px-4 py-3 text-amber-700">
                      {s.warningCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Errors */}
          {validation.errors.length > 0 && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-semibold text-[#B91C1C]">
                Xatolar ({validation.errors.length} ta):
              </p>
              <ul className="mt-2 max-h-48 space-y-1.5 overflow-y-auto text-xs text-[#B91C1C]">
                {validation.errors.map((err, idx) => (
                  <li key={idx}>
                    <code className="font-semibold">{err.path}</code>:{" "}
                    {err.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Warnings */}
          {validation.warnings.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm font-semibold text-[#92400E]">
                Ogohlantirishlar ({validation.warnings.length} ta):
              </p>
              <ul className="mt-2 max-h-36 space-y-1 overflow-y-auto text-xs text-[#92400E]">
                {validation.warnings.map((w, idx) => (
                  <li key={idx}>
                    <code className="font-semibold">{w.path}</code>: {w.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Preview first 5 items */}
          {validation.preview.length > 0 && (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#475569]">
                Oldindan ko'rinish (birinchi {validation.preview.length} ta)
              </p>
              <ul className="space-y-1.5 text-sm">
                {validation.preview.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2"
                  >
                    <div>
                      <span className="font-medium text-[#0F172A]">
                        {item.title}
                      </span>{" "}
                      <span className="text-xs text-[#475569]">
                        — {item.subtitle}
                      </span>
                    </div>
                    <Badge variant="neutral">{item.sectionLabel}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-xs text-[#475569]">
            Eslatma: Import atomar (tranzaksiyali) emas. Xato yuz bersa, ungacha
            bajarilgan qism saqlanib qolgan bo'lishi mumkin.
          </p>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
            <Button variant="secondary" onClick={() => setStep(1)}>
              Orqaga
            </Button>

            <div className="flex flex-wrap gap-2.5">
              {validation.errors.length > 0 &&
                validation.canExecutePartial && (
                  <Button
                    variant="secondary"
                    onClick={() => void handleExecute(true)}
                  >
                    Xatolarsiz qismini yuklash
                  </Button>
                )}

              <Button
                disabled={!validation.isValid}
                onClick={() => void handleExecute(false)}
              >
                Yuklash
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: EXECUTE */}
      {step === 3 && (
        <div className="space-y-5">
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-[#92400E]">
            Import bajarilmoqda. Jarayon tugaguncha sahifani yopmang — aks holda
            import to'xtaydi.
          </div>

          <ProgressBar
            value={progress?.completedUnits ?? 0}
            max={progress?.totalUnits ?? 1}
            label={`Bajarildi: ${progress?.completedUnits ?? 0} / ${progress?.totalUnits ?? 0}${
              progress?.etaSeconds
                ? ` • Taxminiy qolgan vaqt: ~${progress.etaSeconds} soniya`
                : ""
            }`}
          />

          {progress && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SECTION_ORDER.map((sec) => {
                const st = progress.sectionStats[sec];
                if (!st || st.total === 0) return null;
                return (
                  <div
                    key={sec}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs"
                  >
                    <p className="font-semibold text-[#0F172A]">
                      {st.label} ({st.total})
                    </p>
                    <p className="mt-1 text-[#475569]">
                      Yaratildi: <strong className="text-emerald-700">{st.created}</strong>{" "}
                      • O'tkazib yuborildi:{" "}
                      <strong className="text-[#0F172A]">{st.skipped}</strong> •
                      Xato: <strong className="text-[#B91C1C]">{st.failed}</strong>
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex justify-end border-t border-[#E2E8F0] pt-4">
            <Button
              variant="danger"
              onClick={() => abortRef.current?.abort()}
            >
              Bekor qilish
            </Button>
          </div>
        </div>
      )}

      {/* STEP 4: REPORT */}
      {step === 4 && result && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <div className="flex items-center gap-2.5">
              <Badge variant={result.cancelled ? "amber" : "green"}>
                {result.cancelled ? "Qisman (bekor qilindi)" : "Yakunlandi"}
              </Badge>
              <span className="text-sm text-[#475569]">
                Vaqt: {(result.elapsedMs / 1000).toFixed(2)} soniya
              </span>
            </div>
            <span className="text-sm font-medium text-[#0F172A]">
              {result.completedUnits} / {result.totalUnits} element qayta ishlandi
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-left">
              <thead className="bg-[#F8FAFC]">
                <tr>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Bo'lim
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Yaratildi
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    O'tkazib yuborildi
                  </th>
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Xato
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] bg-white text-sm">
                {result.sectionStats.map((st) => (
                  <tr key={st.section}>
                    <td className="px-4 py-3 font-medium text-[#0F172A]">
                      {st.label}
                    </td>
                    <td className="px-4 py-3 font-medium text-emerald-700">
                      {st.created}
                    </td>
                    <td className="px-4 py-3 text-[#475569]">{st.skipped}</td>
                    <td className="px-4 py-3 font-medium text-[#B91C1C]">
                      {st.failed}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {result.notes.length > 0 && (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs text-[#475569]">
              {result.notes.map((n, i) => (
                <p key={i}>{n}</p>
              ))}
            </div>
          )}

          {result.failures.length > 0 && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-semibold text-[#B91C1C]">
                Xato qilgan elementlar ({result.failures.length} ta):
              </p>
              <ul className="mt-2 max-h-48 space-y-1.5 overflow-y-auto text-xs text-[#B91C1C]">
                {result.failures.map((f, idx) => (
                  <li key={idx}>
                    <code className="font-semibold">{f.path}</code> ({f.label}
                    ): {f.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
            <div className="flex flex-wrap gap-2.5">
              <Button
                variant="secondary"
                onClick={() => downloadImportReport(result)}
              >
                Hisobotni yuklab olish
              </Button>
              {hasFailedDocumentItems(result.failedDocument) && (
                <Button
                  variant="secondary"
                  onClick={() => downloadRetryDocument(result.failedDocument)}
                >
                  Xato qilganlarini qayta yuklash uchun fayl
                </Button>
              )}
            </div>

            <div className="flex gap-2.5">
              <Button variant="secondary" onClick={handleReset}>
                Yana yuklash
              </Button>
              {onClose && <Button onClick={onClose}>Yopish</Button>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
