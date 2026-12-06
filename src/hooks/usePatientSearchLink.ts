import { useMemo } from "react";
import { useRouter } from "next/router";
import { trpc } from "@/utils/trpc";
import { paths } from "@/utils/paths";

/** Each place a patient can be opened, for the search's quick links. */
export const patientDestinations = [
  { key: "record", label: "Record", link: paths.patientDetail },
  { key: "vitals", label: "Vitals", link: paths.vitalsDetail },
  { key: "vision", label: "Vision", link: paths.visionUpdateVision },
  { key: "consults", label: "Consult", link: paths.consultsDetail },
  { key: "dental", label: "Dental", link: paths.dentalDetail },
] as const;

export type PatientDestinationKey =
  | (typeof patientDestinations)[number]["key"]
  | "referral";

const stationPrefixes: Record<string, PatientDestinationKey> = {
  "/vitals": "vitals",
  "/vision": "vision",
  "/consults": "consults",
  "/dental": "dental",
};

function matches(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * Where a patient picked in the search opens, from the current route: a
 * station's form on station screens, the latest referral on referral screens,
 * otherwise the patient record. `openLabel` and `placeholder` say which.
 */
export function usePatientSearchLink(): {
  getPatientLink: (patientId: number) => string;
  target: PatientDestinationKey;
  openLabel: string;
  placeholder: string;
} {
  const { pathname } = useRouter();
  const stationKey = Object.entries(stationPrefixes).find(([prefix]) =>
    matches(pathname, prefix),
  )?.[1];
  const onReferrals = matches(pathname, paths.referrals());

  const { data: latestReferrals } =
    trpc.referralRouter.latestByPatient.useQuery(undefined, {
      enabled: onReferrals,
    });

  return useMemo(() => {
    const station = patientDestinations.find((d) => d.key === stationKey);
    if (station) {
      return {
        getPatientLink: station.link,
        target: station.key,
        openLabel: station.label,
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
        target: "referral",
        openLabel: "latest referral",
        placeholder: "Find a patient's referral…",
      };
    }
    return {
      getPatientLink: paths.patientDetail,
      target: "record",
      openLabel: "patient record",
      placeholder: "Search patients and sections…",
    };
  }, [stationKey, onReferrals, latestReferrals]);
}
