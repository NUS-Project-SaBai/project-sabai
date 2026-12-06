import { useId, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "cn";
import { usePersistedToggle } from "@/hooks/usePersistedToggle";

export interface AppPanelProps {
  title?: ReactNode;
  /** One line beside the title; stays visible while collapsed as a summary. */
  description?: ReactNode;
  /** Right side of the header (hidden while collapsed). */
  actions?: ReactNode;
  children?: ReactNode;
  id?: string;
  /** Drop the body padding (for tables and lists that run edge to edge). */
  flush?: boolean;
  /** Header becomes a toggle; the body stays mounted while hidden. */
  collapsible?: boolean;
  defaultOpen?: boolean;
  /** Remember the open/closed choice on this device under this key. */
  collapseKey?: string;
  className?: string;
  bodyClassName?: string;
}

/**
 * A bordered section with a blue header band: the basic block of every
 * screen. Collapsible panels hold reference content (history, photos, notes)
 * so the screen shows the work first.
 */
export function AppPanel({
  title,
  description,
  actions,
  children,
  id,
  flush = false,
  collapsible = false,
  defaultOpen = false,
  collapseKey,
  className,
  bodyClassName,
}: AppPanelProps) {
  const autoId = useId();
  const baseId = id ?? `panel-${autoId.replace(/:/g, "")}`;
  const headingId = `${baseId}-title`;
  const bodyId = `${baseId}-body`;
  const [storedOpen, toggle] = usePersistedToggle(collapseKey, defaultOpen);
  const open = !collapsible || storedOpen;
  const hasHeader = Boolean(title || description || actions);

  return (
    <section
      id={id}
      aria-labelledby={title ? headingId : undefined}
      className={cn("scroll-mt-16 border border-border bg-card", className)}
    >
      {hasHeader ? (
        <header
          className={cn(
            "flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 bg-band px-3 py-1.5",
            open && "border-b border-band-border",
          )}
        >
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-0.5">
            {title ? (
              <h2
                id={headingId}
                className="flex shrink-0 items-center text-[0.8125rem] font-bold text-chrome touch:text-sm"
              >
                {collapsible ? (
                  <button
                    type="button"
                    onClick={toggle}
                    aria-expanded={open}
                    aria-controls={bodyId}
                    className="flex cursor-pointer items-center gap-2 text-left hover:underline touch:min-h-11"
                  >
                    <ChevronRight
                      aria-hidden
                      className={cn(
                        "size-3.5 shrink-0 transition-transform",
                        open && "rotate-90",
                      )}
                    />
                    {title}
                  </button>
                ) : (
                  title
                )}
              </h2>
            ) : null}
            {description ? (
              <div className="min-w-0 text-xs text-muted-foreground touch:text-sm">
                {description}
              </div>
            ) : null}
          </div>
          {actions && open ? (
            <div className="flex flex-wrap items-center gap-2">{actions}</div>
          ) : null}
        </header>
      ) : null}
      <div
        id={bodyId}
        hidden={!open}
        className={cn(!flush && "p-3", bodyClassName)}
      >
        {children}
      </div>
    </section>
  );
}
