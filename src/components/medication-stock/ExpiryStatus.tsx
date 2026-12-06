import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils/date";

/** A batch is flagged this many days before it expires. */
export const EXPIRING_SOON_DAYS = 90;

const DAY_MS = 86_400_000;

function endOfDay(date: Date | string) {
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return end;
}

/** True once the stock's expiry date has passed (expiry is a whole day). */
export function isExpired(expiry: Date | string, now = new Date()) {
  return endOfDay(expiry) < now;
}

/** Whole days left until the end of the expiry day (0 on the day itself). */
export function daysUntilExpiry(expiry: Date | string, now = new Date()) {
  return Math.floor((endOfDay(expiry).getTime() - now.getTime()) / DAY_MS);
}

export type ExpiryFlag = "expired" | "soon" | null;

/** "expired", "soon" (within `EXPIRING_SOON_DAYS`) or null. */
export function expiryFlag(
  expiry: Date | string,
  now = new Date(),
): ExpiryFlag {
  if (isExpired(expiry, now)) return "expired";
  return daysUntilExpiry(expiry, now) < EXPIRING_SOON_DAYS ? "soon" : null;
}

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
  /** False for stock that has left the shelf (dispensed). */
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
