import type { ComponentProps } from "react";
import { Badge } from "@/components/ui/badge";

type BadgeVariant = NonNullable<ComponentProps<typeof Badge>["variant"]>;

/** Active stock is on the shelf; reserved is held for a pending order. */
const STATUS_VARIANTS: Record<string, BadgeVariant> = {
  active: "success",
  reserved: "info",
};

/** A stock row's status: active in green, reserved in blue, the rest quiet. */
export function StockStatusBadge({ status }: { status: string }) {
  return (
    <Badge
      variant={STATUS_VARIANTS[status] ?? "secondary"}
      className="capitalize"
    >
      {status}
    </Badge>
  );
}
