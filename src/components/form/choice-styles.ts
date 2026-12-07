import { cn } from "cn";

/**
 * Segmented "chip" answers shared by `RadioGroupField` and `TypedRadioField`:
 * each option is a bordered label around a visually hidden radio, filled
 * with the primary colour when chosen. 32px tall on desktop, 44px on touch.
 */
export const choiceGroupClassName = (invalid: boolean, className?: string) =>
  cn(
    "flex flex-wrap gap-1",
    invalid && "outline outline-1 outline-offset-2 outline-destructive",
    className,
  );

export const choiceChipClassName = (selected: boolean) =>
  cn(
    "inline-flex min-h-8 cursor-pointer items-center justify-center border px-2.5 text-xs font-medium whitespace-nowrap select-none touch:min-h-11 touch:px-3.5 touch:text-sm",
    "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring has-[:focus-visible]:outline-solid",
    selected
      ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
      : "border-input bg-card text-foreground hover:bg-accent",
  );
