import { FileText } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { paths } from "@/utils/paths";

/**
 * Opens the referral letter PDF in a new tab. `compact` is an icon button for
 * list rows; the label stays its accessible name and tooltip.
 */
export function ReferralPdfLink({
  referralId,
  compact = false,
  className,
}: {
  referralId: number;
  compact?: boolean;
  className?: string;
}) {
  // A plain <a> rather than next/link: the target is an API route.
  return (
    <Button
      asChild
      variant="outline"
      size={compact ? "icon" : "default"}
      className={cn(compact && "touch:size-11", className)}
    >
      <a
        href={paths.referralPdf(referralId)}
        target="_blank"
        rel="noopener noreferrer"
        title={compact ? "View Referral PDF" : undefined}
        aria-label={compact ? "View Referral PDF" : undefined}
      >
        <FileText aria-hidden />
        {compact ? null : "Referral PDF"}
      </a>
    </Button>
  );
}
