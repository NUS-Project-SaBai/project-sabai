import { Button } from "@/components/interactive/Button/Button";

type PaginationProps = {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
};

export function getTotalPages(total: number, pageSize: number) {
  return Math.max(1, Math.ceil(total / pageSize));
}

/**
 * Previous/next controls and a row count for a server-paginated table.
 * Pages are numbered from 1.
 */
export default function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
}: PaginationProps) {
  const totalPages = getTotalPages(total, pageSize);
  const firstRow = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastRow = Math.min(page * pageSize, total);

  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-between border-t border-slate-200 bg-white px-4 py-3"
    >
      <p className="text-sm text-slate-600">
        Showing {firstRow}–{lastRow} of {total}
      </p>
      <div className="flex items-center gap-3">
        <Button
          title="Previous"
          size="small"
          variant="outline"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
        />
        <span className="text-sm text-slate-600">
          Page {page} of {totalPages}
        </span>
        <Button
          title="Next"
          size="small"
          variant="outline"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
        />
      </div>
    </nav>
  );
}
