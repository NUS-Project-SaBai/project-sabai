"use client";

import { Fragment, useState, type ReactNode } from "react";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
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
   * Custom mobile card returning a complete `<li>`. Otherwise use
   * `mobileTitle`/`mobileFields`/`mobileActions` for a standard card.
   */
  mobileCard?: (row: TData) => ReactNode;
  mobileTitle?: (row: TData) => ReactNode;
  mobileFields?: (row: TData) => MobileField[];
  /** Shown to the right of the mobile card title. */
  mobileActions?: (row: TData) => ReactNode;
  mobileListLabel?: string;
  enableSorting?: boolean;
  /**
   * For row components that render their own `<tr>` (e.g. StockRow). Headers
   * and sorting still come from `columns`.
   */
  renderRow?: (row: TData) => ReactNode;
  rowClassName?: (row: TData) => string | undefined;
}

const headerClass =
  "sticky top-0 z-10 bg-background px-3 py-2 text-left text-xs font-medium text-muted-foreground";
const cellClass = "px-3 py-2 text-sm";

const ariaSort = { asc: "ascending", desc: "descending" } as const;

/**
 * A table from `sm` up and stacked cards below it, both fed by one TanStack
 * row model. Sorting is client-side and there is no pagination: lists are
 * clinic-scale.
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
  renderRow,
  rowClassName,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = useState<SortingState>([]);

  // TanStack Table memoizes internally; the React Compiler cannot.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    state: { sorting },
    onSortingChange: setSorting,
    getRowId,
    enableSorting,
  });

  const rows = table.getRowModel().rows;
  const columnCount = table.getVisibleLeafColumns().length;
  const hasMobileCards = Boolean(mobileCard || mobileTitle);

  return (
    <>
      {hasMobileCards ? (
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
              if (mobileCard) {
                return (
                  <Fragment key={row.id}>{mobileCard(row.original)}</Fragment>
                );
              }

              const fields = mobileFields?.(row.original) ?? [];

              return (
                <li
                  key={row.id}
                  className="flex flex-col gap-2 px-4 py-3 sm:px-5"
                >
                  <div className="flex min-h-11 items-center justify-between gap-3">
                    <div className="min-w-0 text-sm font-medium text-foreground">
                      {mobileTitle?.(row.original)}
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
                  const SortIcon =
                    sorted === "asc"
                      ? ArrowUp
                      : sorted === "desc"
                        ? ArrowDown
                        : ArrowUpDown;
                  const label = flexRender(
                    header.column.columnDef.header,
                    header.getContext(),
                  );

                  return (
                    <TableHead
                      key={header.id}
                      colSpan={header.colSpan}
                      className={headerClass}
                      aria-sort={sorted ? ariaSort[sorted] : undefined}
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="flex items-center gap-1 text-left hover:text-foreground"
                        >
                          {label}
                          <SortIcon
                            aria-hidden
                            className={cn(
                              "h-3.5 w-3.5",
                              !sorted && "text-muted-foreground/60",
                            )}
                          />
                        </button>
                      ) : (
                        label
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
