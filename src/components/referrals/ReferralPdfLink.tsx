import { cn } from "cn";
import { HiOutlineDocumentText } from "react-icons/hi2";
import type { ButtonSize } from "@/components/interactive/Button/Button";
import { buttonVariants } from "@/components/ui/button";
import { paths } from "@/utils/paths";

/**
 * Opens the referral's PDF report in a new tab, styled as an indigo outline button.
 * A plain <a> rather than next/link: the target is an API route, not a page.
 *
 * @param size - A Button size; leave it out to size the link through className instead.
 */
export function ReferralPdfLink({
  referralId,
  size,
  className,
}: {
  referralId: number;
  size?: ButtonSize;
  className?: string;
}) {
  return (
    <a
      href={paths.referralPdf(referralId)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        buttonVariants({ variant: "indigo-outline", size }),
        "gap-2",
        className,
      )}
    >
      <HiOutlineDocumentText className="h-5 w-5 shrink-0" />
      View Referral PDF
    </a>
  );
}
