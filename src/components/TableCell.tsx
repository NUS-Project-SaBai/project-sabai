import { ReactNode } from "react";
import { TableCell as UITableCell } from "@/components/ui/table";

interface TableCellProps {
  children: ReactNode;
  className?: string;
}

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
