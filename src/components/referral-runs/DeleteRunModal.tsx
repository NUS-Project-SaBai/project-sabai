import Modal from "@/components/interactive/Modal";
import { Button } from "@/components/interactive/Button/Button";
import { ReferralRun } from "@/db/schema";
import { formatRunDate, formatRunTime } from "@/lib/utils/referralRun";

export default function DeleteRunModal({
  run,
  onConfirm,
  onCancel,
  isDeleting = false,
}: {
  run: ReferralRun;
  onConfirm: () => void;
  onCancel: () => void;
  isDeleting?: boolean;
}) {
  return (
    <Modal title="Confirm Deletion?" onClose={onCancel}>
      <table>
        <tbody>
          <tr>
            <td>Date:</td>
            <td>{formatRunDate(run.date)}</td>
          </tr>
          <tr>
            <td>Time:</td>
            <td>{formatRunTime(run.time)}</td>
          </tr>
          <tr>
            <td>Active:</td>
            <td>{run.isAcceptingNewReferrals ? "Yes" : "No"}</td>
          </tr>
        </tbody>
      </table>
      <div className="flex flex-row gap-2 mt-10">
        <Button
          onClick={onCancel}
          colour="red"
          title="Cancel"
          className="w-full"
        />
        <Button
          onClick={onConfirm}
          colour="emerald"
          disabled={isDeleting}
          title={isDeleting ? "Deleting..." : "Confirm"}
          className="w-full"
        />
      </div>
    </Modal>
  );
}
