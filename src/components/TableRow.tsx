import { ReactNode } from "react";
import { TableRow as UITableRow } from "@/components/ui/table";

interface TableRowProps {
  children: ReactNode;
  className?: string;
}

export default function TableRow({ children, className = "" }: TableRowProps) {
  return (
    <UITableRow className={`hover:bg-slate-50 transition-colors ${className}`}>
      {children}
    </UITableRow>
  );
}
