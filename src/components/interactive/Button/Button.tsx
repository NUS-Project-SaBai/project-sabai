import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export type ButtonColour = "white" | "emerald" | "red" | "indigo";

/**
 * Represents the available visual styles for button components.
 *
 * @description
 * - `filled`: Solid background button with contrasting text
 * - `outline`: Bordered button with transparent background
 */
export type ButtonVariant = "filled" | "outline";

export type ButtonSize = "small" | "medium" | "large";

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

/**
 * A customizable button component with support for multiple styles and variants.
 *
 * @param {() => void} [onClick] - Callback function triggered when the button is clicked
 * @param {string} [title] - The text label displayed on the button
 * @param {React.ReactNode} [icon=<></>] - An icon element to display within the button
 * @param {"button" | "submit" | "reset"} [type="button"] - The HTML button type attribute
 * @param {ButtonColour} [colour="white"] - The color scheme of the button
 * @param {ButtonVariant} [variant="filled"] - The visual style variant of the button @see ButtonVariant
 * @param {ButtonSize} [size="medium"] - The size of the button
 * @param {boolean} [loading=false] - Whether the button is in loading state; disables the button and shows a spinner
 * @param {string} [className] - The classNames of the component
 * @param {string} [aria-label] - Accessible name for the button when the visible title is not enough
 */
export function Button({
  onClick,
  title,
  icon = <></>,
  type = "button",
  colour = "white",
  variant = "filled",
  size = "medium",
  loading = false,
  disabled = false,
  className = "",
  "aria-label": ariaLabel,
}: ButtonProps) {
  return (
    <button
      onClick={onClick}
      type={type}
      title={title}
      aria-label={ariaLabel}
      disabled={loading || disabled}
      className={cn(
        buttonVariants({
          variant: variant === "filled" ? colour : `${colour}-outline`,
          size,
        }),
        className,
      )}
    >
      {loading ? (
        <>
          <Spinner aria-hidden="true" />
          <span>{title}</span>
        </>
      ) : (
        <>
          {icon}
          <span>{title}</span>
        </>
      )}
    </button>
  );
}
