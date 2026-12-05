import { ReactNode, useMemo } from "react";
import PatientTopMenuLayout from "@/components/layouts/PatientTopMenuLayout";
import { trpc } from "@/utils/trpc";
import { paths } from "@/utils/paths";

/**
 * Patient search bar for the referrals pages. Picking a patient opens their
 * latest referral, or their patient page if they have never been referred.
 */
export default function ReferralsLayout({ children }: { children: ReactNode }) {
  const { data: latestReferrals } =
    trpc.referralRouter.latestByPatient.useQuery();

  const latestReferralByPatient = useMemo(
    () =>
      new Map(
        (latestReferrals ?? []).map((row) => [row.patientId, row.referralId]),
      ),
    [latestReferrals],
  );

  const getPatientLink = (patientId: number) => {
    const referralId = latestReferralByPatient.get(patientId);

    return referralId
      ? paths.referralsDetail(referralId)
      : paths.patientDetail(patientId);
  };

  return (
    <PatientTopMenuLayout getPatientLink={getPatientLink}>
      {children}
    </PatientTopMenuLayout>
  );
}
