import { Fragment } from "react";
import Link from "next/link";
import {
  Breadcrumb,
  BreadcrumbItem as BreadcrumbItemPrimitive,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
}

export default function Breadcrumbs({ items }: BreadcrumbsProps) {
  return (
    <Breadcrumb aria-label="Breadcrumb" className="mb-6 overflow-x-auto pb-1">
      <BreadcrumbList className="flex-nowrap whitespace-nowrap">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <Fragment key={item.href ?? item.label}>
              <BreadcrumbItemPrimitive className="shrink-0">
                {item.href ? (
                  <BreadcrumbLink
                    asChild
                    className="text-slate-500 hover:text-slate-700 transition-colors"
                  >
                    <Link href={item.href}>{item.label}</Link>
                  </BreadcrumbLink>
                ) : (
                  <BreadcrumbPage className="font-medium text-slate-900">
                    {item.label}
                  </BreadcrumbPage>
                )}
              </BreadcrumbItemPrimitive>
              {!isLast && <BreadcrumbSeparator className="text-slate-400" />}
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
