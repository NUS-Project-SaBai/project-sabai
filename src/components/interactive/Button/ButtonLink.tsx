import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";

/** A link styled as a small button, for table and card actions that navigate. */
export function ButtonLink({
  className,
  variant = "outline",
  ...props
}: ComponentProps<typeof Link> & { variant?: "default" | "outline" }) {
  return (
    <Link
      className={cn(buttonVariants({ variant, size: "small" }), className)}
      {...props}
    />
  );
}
