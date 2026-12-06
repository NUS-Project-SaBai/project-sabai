import { ReactNode } from "react";
import { TableCell as UITableCell } from "@/components/ui/table";

interface TableCellProps {
  children: ReactNode;
  className?: string;
}

/**
 * Table cell component rendering a `<td>` element with consistent padding and styling.
 * @param {ReactNode} children - The content to display within the table cell
 * @param {string} [className=""] - Additional CSS classes to apply to the cell
 *
 * @example
 * ```tsx
 * <TableCell className="text-center">
 *   Patient Name
 * </TableCell>
 * ```
 */
export default function TableCell({
  children,
  className = "",
}: TableCellProps) {
  return (
    <UITableCell
      className={`px-3 py-2.5 sm:px-6 sm:py-3.5 whitespace-nowrap ${className}`}
    >
      {children}
    </UITableCell>
  );
}
