import { cn } from "cn";
import { HiOutlineDocumentText } from "react-icons/hi2";
import type { ButtonSize } from "@/components/interactive/Button/Button";
import { buttonVariants } from "@/components/ui/button";
import { paths } from "@/utils/paths";

// A plain <a> rather than next/link: the target is an API route, not a page.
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
        buttonVariants({ variant: "outline", size }),
        "gap-2",
        className,
      )}
    >
      <HiOutlineDocumentText className="h-5 w-5 shrink-0" />
      View Referral PDF
    </a>
  );
}
