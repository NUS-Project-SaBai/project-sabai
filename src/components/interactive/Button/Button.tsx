import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

/**
 * Legacy colour names: `emerald`/`indigo` are the primary action, `white` is
 * secondary and `red` is destructive.
 */
export type ButtonColour = "white" | "emerald" | "red" | "indigo";

export type ButtonVariant = "filled" | "outline";

export type ButtonSize = "small" | "medium" | "large";

const filledVariantByColour = {
  white: "secondary",
  emerald: "default",
  indigo: "default",
  red: "destructive",
} as const;

export interface ButtonProps {
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  title?: string;
  icon?: React.ReactNode;
  colour?: ButtonColour;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}

/** `loading` disables the button and swaps the icon for a spinner. */
export function Button({
  onClick,
  title,
  icon,
  type = "button",
  colour = "white",
  variant = "filled",
  size = "medium",
  loading = false,
  disabled = false,
  className,
  "aria-label": ariaLabel,
}: ButtonProps) {
  const semanticVariant =
    variant === "filled" ? filledVariantByColour[colour] : "outline";

  return (
    <button
      onClick={onClick}
      type={type}
      title={title}
      aria-label={ariaLabel}
      disabled={loading || disabled}
      className={cn(
        buttonVariants({ variant: semanticVariant, size }),
        className,
      )}
    >
      {loading ? <Spinner aria-hidden="true" /> : icon}
      <span>{title}</span>
    </button>
  );
}
