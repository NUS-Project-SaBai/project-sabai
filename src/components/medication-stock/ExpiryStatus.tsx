import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils/date";
import { daysUntilExpiry, expiryFlag } from "@/lib/domain/medicationStock";

// One expiry rule for the server and every page: see expiryCutoff.
export {
  daysUntilExpiry,
  EXPIRING_SOON_DAYS,
  expiryFlag,
  isExpired,
  type ExpiryFlag,
} from "@/lib/domain/medicationStock";

export function ExpiredBadge({ className }: { className?: string }) {
  return (
    <Badge variant="destructive" className={cn("align-middle", className)}>
      Expired
    </Badge>
  );
}

/** The expiry date, flagged when it has passed or is close. */
export function ExpiryDate({
  expiry,
  flagged = true,
  now,
}: {
  expiry: Date | string;
  /** False for stock that is not live (see `isLiveStock`). */
  flagged?: boolean;
  now?: Date;
}) {
  const flag = flagged ? expiryFlag(expiry, now) : null;
  const days = daysUntilExpiry(expiry, now);

  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 whitespace-nowrap tabular-nums">
      <span className={cn(flag === "expired" && "text-destructive")}>
        {formatDate(expiry)}
      </span>
      {flag === "expired" ? <ExpiredBadge /> : null}
      {flag === "soon" ? (
        <Badge
          variant="warning"
          title={`Expires in ${days} ${days === 1 ? "day" : "days"}`}
        >
          {days} d left
        </Badge>
      ) : null}
    </span>
  );
}
