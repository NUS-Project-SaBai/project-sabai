import clsx from "clsx";
import { HiOutlineDocumentText } from "react-icons/hi2";
import {
  ButtonSize,
  getButtonTwClassName,
} from "@/components/interactive/Button/buttonStyles";
import { paths } from "@/utils/paths";

/**
 * Opens the referral's PDF report in a new tab, styled as an indigo outline button.
 * A plain <a> rather than next/link: the target is an API route, not a page.
 *
 * @param size - A Button size; leave it out to size the link through className instead.
 */
export function ReferralPdfLink({
  referralId,
  dental = false,
  size,
  className,
}: {
  referralId: number;
  dental?: boolean;
  size?: ButtonSize;
  className?: string;
}) {
  return (
    <a
      href={paths.referralPdf(referralId) + (dental ? "?source=dental" : "")}
      target="_blank"
      rel="noopener noreferrer"
      className={clsx(
        getButtonTwClassName("indigo", "outline", size),
        className,
      )}
    >
      <HiOutlineDocumentText className="h-5 w-5 shrink-0" />
      View Referral PDF
    </a>
  );
}
