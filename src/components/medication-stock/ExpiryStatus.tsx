import { Badge } from "@/components/ui/badge";

/** True once the stock's expiry date has passed (expiry is a whole day). */
export function isExpired(expiry: Date, now = new Date()) {
  const endOfExpiryDay = new Date(expiry);
  endOfExpiryDay.setHours(23, 59, 59, 999);
  return endOfExpiryDay < now;
}

export function ExpiredBadge() {
  return (
    <Badge variant="destructive" className="ml-2 align-middle">
      Expired
    </Badge>
  );
}
