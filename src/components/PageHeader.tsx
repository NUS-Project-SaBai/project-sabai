import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { cn } from "cn";
import type { BreadcrumbItem } from "@/components/Breadcrumbs";
import {
  Breadcrumb,
  BreadcrumbItem as BreadcrumbItemPrimitive,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

interface PageHeaderProps {
  breadcrumbs?: BreadcrumbItem[];
  /** Omit when something else on the page is the h1 (the patient banner). */
  title?: string;
  /** Only when it tells the user something the title does not. */
  description?: ReactNode;
  actions?: ReactNode;
  /** Keep the h1 for assistive tech but show only the breadcrumbs. */
  hideTitle?: boolean;
  className?: string;
}

/**
 * Breadcrumbs, a compact title and the page's primary actions. On phones the
 * current-page crumb is dropped (the title says it) and actions go full width.
 */
export default function PageHeader({
  breadcrumbs = [],
  title,
  description,
  actions,
  hideTitle = false,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2",
        className,
      )}
    >
      <div className="min-w-0">
        {breadcrumbs.length > 0 ? (
          <Breadcrumb
            aria-label="Breadcrumb"
            className={cn(!hideTitle && "mb-0.5")}
          >
            <BreadcrumbList className="gap-1 text-xs sm:gap-1.5">
              {breadcrumbs.map((item, index) => {
                const next = breadcrumbs[index + 1];
                // On phones the current page is already the title below.
                const hideOnPhone = !item.href && !hideTitle && !!title;
                return (
                  <Fragment key={item.href ?? item.label}>
                    <BreadcrumbItemPrimitive
                      className={cn(hideOnPhone && "max-sm:hidden")}
                    >
                      {item.href ? (
                        <BreadcrumbLink asChild>
                          <Link href={item.href}>{item.label}</Link>
                        </BreadcrumbLink>
                      ) : (
                        <BreadcrumbPage>{item.label}</BreadcrumbPage>
                      )}
                    </BreadcrumbItemPrimitive>
                    {next ? (
                      <BreadcrumbSeparator
                        className={cn(
                          !next.href &&
                            !hideTitle &&
                            !!title &&
                            "max-sm:hidden",
                        )}
                      />
                    ) : null}
                  </Fragment>
                );
              })}
            </BreadcrumbList>
          </Breadcrumb>
        ) : null}
        {title ? (
          <h1
            className={cn(
              "text-base leading-snug font-bold text-foreground sm:text-lg",
              hideTitle && "sr-only",
            )}
          >
            {title}
          </h1>
        ) : null}
        {description ? (
          <p className="text-xs text-muted-foreground touch:text-sm">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:*:flex-1">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
