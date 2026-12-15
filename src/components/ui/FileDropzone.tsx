import { useId, useRef, useState, type DragEvent } from "react";

interface FileDropzoneProps {
  accept?: string;
  file: File | null;
  onFileSelect: (file: File | null) => void;
  disabled?: boolean;
  helperText?: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function FileDropzone({
  accept = ".json,application/json",
  file,
  onFileSelect,
  disabled = false,
  helperText = "Faqat .json fayl (maksimal 5 MB)",
}: FileDropzoneProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (!disabled) setDragging(true);
  }

  function handleDragLeave(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) onFileSelect(dropped);
  }

  return (
    <div>
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${
          dragging
            ? "border-[#2F55D4] bg-[#E0E7FF]/40"
            : "border-[#CBD5E1] bg-[#F8FAFC]"
        } ${disabled ? "opacity-60" : ""}`}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={accept}
          disabled={disabled}
          className="sr-only"
          onChange={(e) => {
            const selected = e.target.files?.[0] ?? null;
            onFileSelect(selected);
            e.target.value = "";
          }}
        />

        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#2F55D4] shadow-sm">
          <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6">
            <path
              d="M12 16V4m0 0l-4 4m4-4l4 4M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <p className="text-sm font-medium text-[#0F172A]">
          Faylni shu yerga tashlang yoki kompyuterdan tanlang
        </p>
        <p className="mt-1 text-xs text-[#475569]">{helperText}</p>

        <label
          htmlFor={inputId}
          className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[10px] border border-[#CBD5E1] bg-white px-4 text-sm font-medium text-[#0F172A] transition hover:bg-slate-50"
        >
          Fayl tanlash
        </label>
      </div>

      {file && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-[10px] border border-[#E2E8F0] bg-white px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-[#0F172A]">
              {file.name}
            </p>
            <p className="text-xs text-[#475569]">{formatBytes(file.size)}</p>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onFileSelect(null)}
            className="min-h-[44px] rounded-[10px] px-3 text-sm font-medium text-[#B91C1C] hover:bg-red-50 disabled:opacity-50"
          >
            Olib tashlash
          </button>
        </div>
      )}
    </div>
  );
}
