import { TableHeader as UITableHeader, TableHead } from "@/components/ui/table";

export default function TableHeader({ headers }: { headers: string[] }) {
  return (
    <UITableHeader className="bg-slate-50">
      <tr>
        {headers.map((header) => (
          <TableHead
            key={header}
            scope="col"
            className="px-3 py-3 sm:px-6 text-left text-xs font-medium text-slate-500"
          >
            {header}
          </TableHead>
        ))}
      </tr>
    </UITableHeader>
  );
}
