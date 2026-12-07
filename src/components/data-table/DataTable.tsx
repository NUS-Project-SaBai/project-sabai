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

/** One label/value pair in a declarative mobile card's definition list. */
export interface MobileField {
  label: string;
  value: ReactNode;
}

export interface DataTableProps<TData extends RowData> {
  // TanStack's heterogeneous column arrays need `any` for the cell value type.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: ColumnDef<TData, any>[];
  data: TData[];
  getRowId?: (originalRow: TData, index: number) => string;
  emptyMessage: string;
  /**
   * Fully custom mobile card. Return a complete `<li>`; the DataTable supplies
   * the `<ul>`. Use this when a row needs bespoke layout, otherwise prefer the
   * declarative `mobileTitle`/`mobileFields`/`mobileActions` trio below.
   */
  mobileCard?: (row: TData) => ReactNode;
  /** Headline of the declarative mobile card, e.g. a brand name. */
  mobileTitle?: (row: TData) => ReactNode;
  /** Definition-list fields shown under the mobile card headline. */
  mobileFields?: (row: TData) => MobileField[];
  /** Actions rendered on the right of the mobile card headline. */
  mobileActions?: (row: TData) => ReactNode;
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
  "sticky top-0 z-10 bg-background px-3 py-2 text-left text-xs font-medium text-muted-foreground";
const cellClass = "px-3 py-2 text-sm";

/**
 * Shared data table: one TanStack Table row model feeds the >=sm table and the
 * <sm cards. Sorting is client-side; lists are clinic-scale, so there is
 * intentionally no pagination row model.
 *
 * Mobile cards come in two shapes. `mobileCard` is a full custom `<li>` for
 * rows with bespoke layout; `mobileTitle` builds a quiet definition-style card
 * from the same row model, so ordinary administration tables need no
 * hand-written card renderer.
 */
export default function DataTable<TData extends RowData>({
  columns,
  data,
  getRowId,
  emptyMessage,
  mobileCard,
  mobileTitle,
  mobileFields,
  mobileActions,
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
  const hasMobileCards = Boolean(mobileCard || mobileTitle);

  return (
    <>
      {mobileCard ? (
        <ul
          aria-label={mobileListLabel}
          className="divide-y divide-border/60 sm:hidden"
        >
          {rows.length === 0 ? (
            <li className="p-12 text-center text-sm text-muted-foreground">
              {emptyMessage}
            </li>
          ) : (
            rows.map((row) => (
              <Fragment key={row.id}>{mobileCard(row.original)}</Fragment>
            ))
          )}
        </ul>
      ) : mobileTitle ? (
        <ul
          aria-label={mobileListLabel}
          className="divide-y divide-border/60 sm:hidden"
        >
          {rows.length === 0 ? (
            <li className="p-12 text-center text-sm text-muted-foreground">
              {emptyMessage}
            </li>
          ) : (
            rows.map((row) => {
              const fields = mobileFields?.(row.original) ?? [];

              return (
                <li
                  key={row.id}
                  className="flex flex-col gap-2 px-4 py-3 sm:px-5"
                >
                  <div className="flex min-h-11 items-center justify-between gap-3">
                    <div className="min-w-0 text-sm font-medium text-foreground">
                      {mobileTitle(row.original)}
                    </div>
                    {mobileActions ? (
                      <div className="flex shrink-0 items-center gap-2">
                        {mobileActions(row.original)}
                      </div>
                    ) : null}
                  </div>
                  {fields.length > 0 ? (
                    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                      {fields.map((field) => (
                        <Fragment key={field.label}>
                          <dt className="text-xs text-muted-foreground">
                            {field.label}
                          </dt>
                          <dd className="min-w-0 break-words text-sm text-foreground">
                            {field.value}
                          </dd>
                        </Fragment>
                      ))}
                    </dl>
                  ) : null}
                </li>
              );
            })
          )}
        </ul>
      ) : null}

      <div
        className={cn("overflow-x-auto", hasMobileCards && "hidden sm:block")}
      >
        <Table className="min-w-full tabular-nums">
          <TableHeader className="[&_th]:sticky [&_th]:top-0 [&_th]:z-10 [&_th]:bg-background">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow
                key={headerGroup.id}
                className="border-border hover:bg-transparent"
              >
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
                          className="flex items-center gap-1 text-left hover:text-foreground"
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
                              className="h-3.5 w-3.5 text-muted-foreground/60"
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
          <TableBody className="bg-card">
            {rows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell
                  colSpan={columnCount}
                  className="p-12 text-center text-sm text-muted-foreground"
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
                <TableRow
                  key={row.id}
                  className={cn(
                    "border-border/60 hover:bg-muted/40",
                    rowClassName?.(row.original),
                  )}
                >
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
