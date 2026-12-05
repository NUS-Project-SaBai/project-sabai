"use client";

import { Fragment, useState, type ReactNode } from "react";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type OnChangeFn,
  type RowData,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "cn";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface DataTableProps<TData extends RowData> {
  // TanStack's heterogeneous column arrays need `any` for the cell value type.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: ColumnDef<TData, any>[];
  data: TData[];
  getRowId?: (originalRow: TData, index: number) => string;
  emptyMessage: string;
  /**
   * Small screens render stacked cards instead of the table when this is
   * provided. Return a complete `<li>`; the DataTable supplies the `<ul>`.
   */
  mobileCard?: (row: TData) => ReactNode;
  /** Accessible name for the stacked-card list, e.g. "Broadcast history". */
  mobileListLabel?: string;
  enableSorting?: boolean;
  /** Controlled sorting state. Omit to let the DataTable own it. */
  sorting?: SortingState;
  onSortingChange?: OnChangeFn<SortingState>;
  /**
   * Escape hatch for legacy row components that render their own `<tr>`
   * (e.g. StockRow). Headers and sorting still come from `columns`.
   */
  renderRow?: (row: TData) => ReactNode;
  rowClassName?: (row: TData) => string | undefined;
}

const headerClass =
  "sticky top-0 z-10 bg-slate-50 px-3 py-3 text-left text-xs font-medium text-slate-500 sm:px-6";
const cellClass = "px-3 py-2.5 sm:px-6 sm:py-3.5";

/**
 * Shared data table: one TanStack Table row model feeds the >=sm table and the
 * <sm stacked cards. Sorting is client-side; lists are clinic-scale, so there
 * is intentionally no pagination row model.
 */
export default function DataTable<TData extends RowData>({
  columns,
  data,
  getRowId,
  emptyMessage,
  mobileCard,
  mobileListLabel,
  enableSorting = true,
  sorting,
  onSortingChange,
  renderRow,
  rowClassName,
}: DataTableProps<TData>) {
  const [internalSorting, setInternalSorting] = useState<SortingState>([]);
  const sortingState = sorting ?? internalSorting;
  const handleSortingChange = onSortingChange ?? setInternalSorting;

  // TanStack Table returns functions that cannot be memoized by the React
  // Compiler; the library's own memoization is the source of truth.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    state: { sorting: sortingState },
    onSortingChange: handleSortingChange,
    getRowId,
    enableSorting,
  });

  const rows = table.getRowModel().rows;
  const columnCount = table.getVisibleLeafColumns().length;

  return (
    <>
      {mobileCard ? (
        <ul
          aria-label={mobileListLabel}
          className="divide-y divide-slate-200 sm:hidden"
        >
          {rows.length === 0 ? (
            <li className="p-12 text-center text-sm text-slate-500">
              {emptyMessage}
            </li>
          ) : (
            rows.map((row) => (
              <Fragment key={row.id}>{mobileCard(row.original)}</Fragment>
            ))
          )}
        </ul>
      ) : null}

      <div className={cn("overflow-x-auto", mobileCard && "hidden sm:block")}>
        <Table className="min-w-full divide-y divide-slate-200 tabular-nums">
          <TableHeader className="[&_th]:sticky [&_th]:top-0 [&_th]:z-10 [&_th]:bg-slate-50">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const sorted = header.column.getIsSorted();

                  return (
                    <TableHead
                      key={header.id}
                      colSpan={header.colSpan}
                      className={headerClass}
                      aria-sort={
                        sorted === "asc"
                          ? "ascending"
                          : sorted === "desc"
                            ? "descending"
                            : undefined
                      }
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="flex items-center gap-1 text-left hover:text-slate-900"
                        >
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                          {sorted === "asc" ? (
                            <ArrowUp aria-hidden className="h-3.5 w-3.5" />
                          ) : sorted === "desc" ? (
                            <ArrowDown aria-hidden className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowUpDown
                              aria-hidden
                              className="h-3.5 w-3.5 text-slate-400"
                            />
                          )}
                        </button>
                      ) : (
                        flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody className="divide-y divide-slate-200 bg-white">
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={columnCount}
                  className="p-12 text-center text-sm text-slate-500"
                >
                  {emptyMessage}
                </TableCell>
              </TableRow>
            ) : renderRow ? (
              rows.map((row) => (
                <Fragment key={row.id}>{renderRow(row.original)}</Fragment>
              ))
            ) : (
              rows.map((row) => (
                <TableRow key={row.id} className={rowClassName?.(row.original)}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className={cellClass}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
