import { HiExclamationTriangle } from "react-icons/hi2";
import clsx from "clsx";
import { trpc } from "@/utils/trpc";
import {
  collectVitalClinicalFlags,
  formatScoliosisFlag,
  formatYesNo,
  type ClinicalFlag,
} from "@/lib/utils/vitals";
import {
  PUBERTY_ITEMS_BY_GENDER,
  type PubertyFlag,
} from "@/lib/constants/puberty";
import type { Gender } from "@/types/patient";

type ScreeningAnswer = {
  id: string;
  label: string;
  value: "Yes" | "No";
  flagged: boolean;
};

function FlagBadge({ flag }: { flag: ClinicalFlag }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset",
        flag.severity === "warning"
          ? "bg-warning-subtle text-warning"
          : "bg-danger-subtle text-danger",
      )}
      title={flag.detail}
    >
      <HiExclamationTriangle aria-hidden="true" className="mr-1 h-4 w-4" />
      {flag.label}
    </span>
  );
}

function ScreeningRow({ answer }: { answer: ScreeningAnswer }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded bg-slate-100 px-3 py-2 text-sm">
      <span className="font-medium text-slate-900">{answer.label}</span>
      <span
        className={clsx(
          "inline-flex items-center gap-1 font-semibold",
          answer.flagged ? "text-danger" : "text-slate-700",
        )}
      >
        {answer.flagged && (
          <HiExclamationTriangle aria-hidden="true" className="h-4 w-4" />
        )}
        {answer.value}
      </span>
    </div>
  );
}

/**
 * Clinical flags shown above vitals on the consults page: abnormal vitals
 * thresholds plus registration scoliosis / pallor / puberty yes-no answers.
 */
export function ClinicalFlagsPanel({
  visitId,
  visitDate,
  patient,
}: {
  visitId: number;
  visitDate: Date | string;
  patient: { dateOfBirth: Date; gender: Gender };
}) {
  const { data: vitals } = trpc.vitalsRouter.getByVisitId.useQuery({ visitId });
  const { data: childVitals } = trpc.childVitalsRouter.getByVisitId.useQuery({
    visitId,
  });
  const { data: puberty } = trpc.pubertyRouter.getByVisitId.useQuery({
    visitId,
  });

  const vitalFlags = collectVitalClinicalFlags({
    systolic: vitals?.systolic,
    diastolic: vitals?.diastolic,
    temperature: vitals?.temperature,
    height: vitals?.height,
    weight: vitals?.weight,
    dateOfBirth: patient.dateOfBirth,
    gender: patient.gender,
    asOf: new Date(visitDate),
  });

  const screeningAnswers: ScreeningAnswer[] = [];

  const scoliosis = formatScoliosisFlag(childVitals?.scoliosis);
  if (scoliosis) {
    screeningAnswers.push({
      id: "scoliosis",
      label: "Scoliosis",
      value: scoliosis,
      flagged: scoliosis === "Yes",
    });
  }

  if (childVitals?.pallor != null) {
    screeningAnswers.push({
      id: "pallor",
      label: "Pallor",
      value: childVitals.pallor ? "Yes" : "No",
      flagged: childVitals.pallor === true,
    });
  }

  if (puberty) {
    for (const item of PUBERTY_ITEMS_BY_GENDER[patient.gender]) {
      const value = puberty[item.flag as PubertyFlag];
      if (value == null) continue;
      // Puberty answers are shown for context; Yes is not treated as abnormal.
      screeningAnswers.push({
        id: item.flag,
        label: item.label,
        value: formatYesNo(value) as "Yes" | "No",
        flagged: false,
      });
    }
  }

  if (vitalFlags.length === 0 && screeningAnswers.length === 0) {
    return null;
  }

  return (
    <section className="space-y-4" aria-label="Clinical flags">
      <h2 className="text-base font-bold text-slate-900">Clinical Flags</h2>

      {vitalFlags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {vitalFlags.map((flag) => (
            <FlagBadge key={flag.id} flag={flag} />
          ))}
        </div>
      )}

      {screeningAnswers.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-bold text-slate-600">
            Registration Screening
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {screeningAnswers.map((answer) => (
              <ScreeningRow key={answer.id} answer={answer} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
