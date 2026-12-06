import { useMemo } from "react";
import { useRouter } from "next/router";
import { trpc } from "@/utils/trpc";
import { paths } from "@/utils/paths";

const stationLinks: {
  prefix: string;
  label: string;
  link: (id: number) => string;
}[] = [
  { prefix: "/vitals", label: "Vitals", link: paths.vitalsDetail },
  { prefix: "/vision", label: "Vision", link: paths.visionUpdateVision },
  { prefix: "/consults", label: "Consult", link: paths.consultsDetail },
  { prefix: "/dental", label: "Dental", link: paths.dentalDetail },
];

function matches(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * Where a patient picked in the header search opens, from the current route:
 * a station's form on station screens, the latest referral on referral
 * screens, otherwise the patient record. `placeholder` says which.
 */
export function usePatientSearchLink(): {
  getPatientLink: (patientId: number) => string;
  placeholder: string;
} {
  const { pathname } = useRouter();
  const station = stationLinks.find((entry) => matches(pathname, entry.prefix));
  const onReferrals = matches(pathname, paths.referrals());

  const { data: latestReferrals } =
    trpc.referralRouter.latestByPatient.useQuery(undefined, {
      enabled: onReferrals,
    });

  return useMemo(() => {
    if (station) {
      return {
        getPatientLink: station.link,
        placeholder: `Find patient for ${station.label}…`,
      };
    }
    if (onReferrals) {
      const latest = new Map(
        (latestReferrals ?? []).map((row) => [row.patientId, row.referralId]),
      );
      return {
        getPatientLink: (patientId: number) => {
          const referralId = latest.get(patientId);
          return referralId
            ? paths.referralsDetail(referralId)
            : paths.patientDetail(patientId);
        },
        placeholder: "Find a patient's referral…",
      };
    }
    return {
      getPatientLink: paths.patientDetail,
      placeholder: "Search patients…",
    };
  }, [station, onReferrals, latestReferrals]);
}
