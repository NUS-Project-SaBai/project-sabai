import type { ReactNode } from "react";
import Link from "next/link";
import { FlaskConical, Package, Tag } from "lucide-react";
import { cn } from "cn";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { trpc } from "@/utils/trpc";
import { paths } from "@/utils/paths";

export type StockTab = "stock" | "brands" | "ingredients";

const TABS = [
  {
    key: "stock",
    label: "Stock",
    href: paths.medicationStock(),
    icon: Package,
    pageTitle: "Medication Stock",
  },
  {
    key: "brands",
    label: "Brands",
    href: paths.medicationBrands(),
    icon: Tag,
    pageTitle: "Medication Brands",
  },
  {
    key: "ingredients",
    label: "Active ingredients",
    shortLabel: "Ingredients",
    href: paths.medicationActiveIngredients(),
    icon: FlaskConical,
    pageTitle: "Medication Active Ingredients",
  },
] as const;

/**
 * The shared frame of the Stock screen. Stock, brands and active ingredients
 * keep their own routes but read as one page: the same header, a tab strip
 * with how many of each there are, an optional toolbar (search and filters)
 * and the tab's list, all in one panel.
 */
export function StockArea({
  tab,
  actions,
  toolbar,
  children,
}: {
  tab: StockTab;
  /** The tab's primary action, in the page header. */
  actions?: ReactNode;
  /** Search and filters, under the tab strip. */
  toolbar?: ReactNode;
  children: ReactNode;
}) {
  // React Query shares these with the tab's own list; they feed the counts.
  const stock =
    trpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery({
      page: 1,
      pageSize: 1,
    });
  const brands =
    trpc.medicationBrandRouter.listWithActiveIngredientName.useQuery();
  const ingredients = trpc.medicationActiveIngredientsRouter.list.useQuery();
  const counts: Record<StockTab, number | undefined> = {
    stock: stock.data?.total,
    brands: brands.data?.length,
    ingredients: ingredients.data?.length,
  };

  const current = TABS.find((item) => item.key === tab)!;

  return (
    <div className="flex flex-col gap-3">
      <PageTitle title={current.pageTitle} />
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: paths.home() },
          tab === "stock"
            ? { label: "Medication Stock" }
            : { label: "Medication Stock", href: paths.medicationStock() },
          ...(tab === "stock" ? [] : [{ label: current.label }]),
        ]}
        title="Medication Stock"
        className="mb-0"
        actions={actions}
      />

      <section
        aria-label={current.label}
        className="border border-border bg-card"
      >
        <nav
          aria-label="Stock sections"
          className="flex border-b border-band-border bg-band"
        >
          {TABS.map((item) => {
            const isCurrent = item.key === tab;
            const count = counts[item.key];
            const Icon = item.icon;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={isCurrent ? "page" : undefined}
                className={cn(
                  "flex h-9 min-w-0 items-center justify-center gap-1.5 border-r border-band-border px-3 text-[0.8125rem] font-bold text-chrome hover:bg-accent focus-visible:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring max-sm:flex-1 max-sm:px-1.5 touch:h-11 touch:text-sm",
                  isCurrent &&
                    "bg-card shadow-[inset_0_3px_0_var(--color-primary)] hover:bg-card",
                )}
              >
                <Icon aria-hidden className="size-4 shrink-0 max-sm:hidden" />
                {"shortLabel" in item ? (
                  <>
                    <span className="truncate max-sm:hidden">{item.label}</span>
                    <span className="truncate sm:hidden">
                      {item.shortLabel}
                    </span>
                  </>
                ) : (
                  <span className="truncate">{item.label}</span>
                )}
                {count !== undefined ? (
                  <span className="shrink-0 text-xs font-semibold text-muted-foreground tabular-nums">
                    <span className="sr-only">(</span>
                    {count}
                    <span className="sr-only">)</span>
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>
        {toolbar ? (
          <div className="flex flex-col gap-2 border-b border-border p-2 sm:flex-row sm:flex-wrap sm:items-center">
            {toolbar}
          </div>
        ) : null}
        {children}
      </section>
    </div>
  );
}
