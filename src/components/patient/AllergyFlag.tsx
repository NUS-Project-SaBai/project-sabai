import { Check, CircleHelp, TriangleAlert } from "lucide-react";
import { cn } from "cn";
import { parseDrugAllergies } from "@/lib/utils/patient";

/**
 * Drug allergy flag, styled after a hospital's red allergy wristband: solid
 * red with white text, so it never looks like the rest of the screen.
 *
 * - `compact` (lists): the first allergy and a "+N" count; the full list is
 *   in the tooltip and read to screen readers. Renders nothing without one.
 * - `full` (patient banner): every allergy as plain text, full width, never
 *   behind a click. No allergies is a quiet line; an empty answer is amber,
 *   because someone should ask.
 */
export function AllergyFlag({
  allergy,
  variant = "compact",
  className,
}: {
  allergy: string | null | undefined;
  variant?: "compact" | "full";
  className?: string;
}) {
  const items = parseDrugAllergies(allergy);
  const heading =
    items.length === 1 ? "Drug allergy" : `${items.length} drug allergies`;
  const summary = `${heading}: ${items.join(", ")}`;

  if (variant === "compact") {
    if (items.length === 0) return null;
    return (
      <span
        title={summary}
        className={cn(
          "inline-flex max-w-full min-w-0 items-center gap-1 bg-destructive pr-1.5 pl-1 text-xs leading-5 font-semibold text-white",
          className,
        )}
      >
        <TriangleAlert aria-hidden className="size-3.5 shrink-0" />
        <span className="sr-only">{summary}</span>
        <span aria-hidden className="truncate">
          {items[0]}
        </span>
        {items.length > 1 ? (
          <span aria-hidden className="shrink-0 font-normal text-white/80">
            +{items.length - 1}
          </span>
        ) : null}
      </span>
    );
  }

  if (items.length > 0) {
    return (
      <div
        role="group"
        aria-label={heading}
        className={cn(
          "grid grid-cols-1 gap-x-4 gap-y-0.5 bg-destructive px-3 py-1.5 text-white sm:grid-cols-[auto_minmax(0,1fr)] sm:items-baseline",
          className,
        )}
      >
        <p className="text-sm whitespace-nowrap text-white/85">
          <TriangleAlert
            aria-hidden
            className="mr-1.5 inline size-4 -translate-y-px align-middle"
          />
          {heading}
        </p>
        <p className="text-sm font-bold">
          {items.map((item, index) => (
            <span key={`${item}-${index}`}>
              <span className="whitespace-nowrap">{item}</span>
              {index < items.length - 1 ? (
                <span className="font-normal text-white/70">, </span>
              ) : null}
            </span>
          ))}
        </p>
      </div>
    );
  }

  const recorded = Boolean(allergy?.trim());
  const Icon = recorded ? Check : CircleHelp;
  return (
    <p
      className={cn(
        "flex items-center gap-1.5 border-t px-3 py-1 text-xs touch:text-sm",
        recorded
          ? "border-band-border text-muted-foreground"
          : "border-warning-border bg-warning-subtle font-semibold text-warning",
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {recorded
        ? "No known drug allergies"
        : "Drug allergies not recorded. Ask the patient and add them to their details."}
    </p>
  );
}
