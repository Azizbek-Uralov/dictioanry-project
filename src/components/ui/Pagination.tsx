import { Button } from "./Button";
import { Select } from "./FormField";

interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  onPageChange: (nextPage: number) => void;
  onLimitChange?: (nextLimit: number) => void;
}

export function Pagination({
  page,
  totalPages,
  total,
  limit,
  onPageChange,
  onLimitChange,
}: PaginationProps) {
  const safeTotalPages = Math.max(1, totalPages);

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3">
      <div className="flex items-center gap-3 text-sm text-[#475569]">
        <span>
          Jami <strong className="font-semibold text-[#0F172A]">{total}</strong> ta
        </span>
        <span className="text-slate-300">|</span>
        <span>
          Sahifa <strong className="font-semibold text-[#0F172A]">{page}</strong> /{" "}
          {safeTotalPages}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onLimitChange && (
          <div className="flex items-center gap-2">
            <label htmlFor="pagination-limit" className="text-xs text-[#475569]">
              Sahifada:
            </label>
            <Select
              id="pagination-limit"
              value={limit}
              onChange={(e) => onLimitChange(Number(e.target.value))}
              className="!w-20 !px-2"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </Select>
          </div>
        )}

        <Button
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Oldingi
        </Button>
        <Button
          variant="secondary"
          disabled={page >= safeTotalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Keyingi
        </Button>
      </div>
    </div>
  );
}
