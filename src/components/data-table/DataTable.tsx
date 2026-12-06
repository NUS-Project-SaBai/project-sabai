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
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight } from "lucide-react";
import { cn } from "cn";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    /** Classes for the column's header and cells, e.g. "max-lg:hidden". */
    className?: string;
  }
}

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
   * For row components that render their own `<tr>`. Headers
   * and sorting still come from `columns`.
   */
  renderRow?: (row: TData) => ReactNode;
  rowClassName?: (row: TData) => string | undefined;
  /**
   * Makes each row one link (desktop row and phone card): the first cell's
   * content becomes a link stretched over the row, so there is no per-row
   * "View" button. Buttons and inputs in other cells stay clickable.
   */
  getRowHref?: (row: TData) => string;
  /** Screen-reader prefix for the row link, e.g. "Open record:". */
  rowLinkLabel?: string;
  /** Extra classes for the desktop table wrapper. */
  className?: string;
}

const headerClass =
  "h-8 border-b border-input bg-band px-3 py-1 text-left text-xs font-semibold text-chrome";
const cellClass = "px-3 py-1.5 text-sm align-middle";
/** A link stretched over its row; other controls sit above it (z-[1]). */
const stretchedLink =
  "after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring";
const raised =
  "[&_a:not(.row-link)]:relative [&_a:not(.row-link)]:z-[1] [&_button]:relative [&_button]:z-[1] [&_input]:relative [&_input]:z-[1] [&_select]:relative [&_select]:z-[1] [&_[role=combobox]]:relative [&_[role=combobox]]:z-[1]";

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
  getRowHref,
  rowLinkLabel,
  className,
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
              const href = getRowHref?.(row.original);
              const title = mobileTitle?.(row.original);

              return (
                <li
                  key={row.id}
                  className={cn(
                    "flex flex-col gap-1.5 px-3 py-2.5",
                    href &&
                      "relative hover:bg-accent/60 has-[a.row-link:focus-visible]:bg-accent",
                    href && raised,
                  )}
                >
                  <div className="flex min-h-9 items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 text-sm font-semibold text-foreground">
                      {href ? (
                        <Link
                          href={href}
                          className={cn("row-link block", stretchedLink)}
                        >
                          {rowLinkLabel ? (
                            <span className="sr-only">{`${rowLinkLabel} `}</span>
                          ) : null}
                          {title}
                        </Link>
                      ) : (
                        title
                      )}
                    </div>
                    {mobileActions ? (
                      <div className="flex shrink-0 items-center gap-2">
                        {mobileActions(row.original)}
                      </div>
                    ) : null}
                    {href ? (
                      <ChevronRight
                        aria-hidden
                        className="size-4 shrink-0 text-muted-foreground"
                      />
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

      <div className={cn(hasMobileCards && "hidden sm:block", className)}>
        <Table className="min-w-full tabular-nums">
          <TableHeader>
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
                      className={cn(
                        headerClass,
                        header.column.columnDef.meta?.className,
                      )}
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
                {getRowHref ? (
                  <TableHead aria-hidden className={cn(headerClass, "w-8")} />
                ) : null}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody className="bg-card [&>tr:nth-child(even)]:bg-stripe">
            {rows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell
                  colSpan={columnCount + (getRowHref ? 1 : 0)}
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
              rows.map((row) => {
                const href = getRowHref?.(row.original);
                return (
                  <TableRow
                    key={row.id}
                    className={cn(
                      "group/row border-border/70 hover:bg-accent/50 focus-within:bg-accent",
                      href && "relative cursor-pointer",
                      href && raised,
                      rowClassName?.(row.original),
                    )}
                  >
                    {row.getVisibleCells().map((cell, index) => {
                      const content = flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      );
                      return (
                        <TableCell
                          key={cell.id}
                          className={cn(
                            cellClass,
                            cell.column.columnDef.meta?.className,
                          )}
                        >
                          {href && index === 0 ? (
                            <Link
                              href={href}
                              className={cn(
                                "row-link block group-hover/row:text-primary",
                                stretchedLink,
                              )}
                            >
                              {rowLinkLabel ? (
                                <span className="sr-only">{`${rowLinkLabel} `}</span>
                              ) : null}
                              {content}
                            </Link>
                          ) : (
                            content
                          )}
                        </TableCell>
                      );
                    })}
                    {href ? (
                      <TableCell className={cn(cellClass, "w-8 pl-0")}>
                        <ChevronRight
                          aria-hidden
                          className="size-4 text-muted-foreground group-hover/row:text-primary"
                        />
                      </TableCell>
                    ) : null}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
