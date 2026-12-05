import { ReactNode } from "react";
import Breadcrumbs, { BreadcrumbItem } from "@/components/Breadcrumbs";

interface PageHeaderProps {
  breadcrumbs: BreadcrumbItem[];
  title: string;
  description: string;
  actions?: ReactNode;
}

export default function PageHeader({
  breadcrumbs,
  title,
  description,
  actions,
}: PageHeaderProps) {
  return (
    <div className="w-full mx-auto">
      <Breadcrumbs items={breadcrumbs} />
      <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {title}
          </h1>
          <p className="mt-2 text-sm sm:text-base text-muted-foreground">
            {description}
          </p>
        </div>
        {actions}
      </div>
    </div>
  );
}
