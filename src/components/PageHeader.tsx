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
    <div className="w-full">
      {/* Compact breadcrumb rail; the shared Breadcrumbs keeps its own
       * standalone spacing on detail pages. */}
      <div className="mb-2 [&>nav]:mb-0 [&>nav]:pb-0 [&_[data-slot=breadcrumb-list]]:text-xs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <div className="mb-4 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-balance text-foreground sm:text-2xl">
            {title}
          </h1>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            {description}
          </p>
        </div>
        {actions ? (
          <div className="flex w-full shrink-0 flex-wrap gap-2 sm:w-auto sm:justify-end">
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );
}
