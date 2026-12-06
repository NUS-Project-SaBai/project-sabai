import { ReactNode } from "react";
import { TableRow as UITableRow } from "@/components/ui/table";

interface TableRowProps {
  children: ReactNode;
  className?: string;
}

/**
 * Table row component rendering a `<tr>` element with hover effects.
 *
 * @param {ReactNode} children - The table cells or other content to display within the row
 * @param {string} [className=""] - Additional CSS classes to apply to the row
 *
 * @example
 * ```tsx
 * <TableRow>
 *   <TableCell>John Doe</TableCell>
 *   <TableCell>25</TableCell>
 * </TableRow>
 * ```
 */
export default function TableRow({ children, className = "" }: TableRowProps) {
  return (
    <UITableRow className={`hover:bg-slate-50 transition-colors ${className}`}>
      {children}
    </UITableRow>
  );
}
