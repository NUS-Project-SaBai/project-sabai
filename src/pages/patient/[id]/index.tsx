import { formatDate } from "@/lib/utils/date";
import { formatVisitTime } from "@/lib/utils/visit";
import PatientTopMenuLayout from "@/components/layouts/PatientTopMenuLayout";
import { PatientPhoto } from "@/components/PatientPhoto";
import PatientDetailSkeleton from "@/components/PatientDetailSkeleton";
import PageTitle from "@/components/PageTitle";
import { trpc } from "@/utils/trpc";
import { useRouter } from "next/router";
import { cn } from "cn";
import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import Breadcrumbs from "@/components/Breadcrumbs";
import { paths } from "@/utils/paths";
import { calculateAge, formatPatientId } from "@/lib/utils/patient";
import { genderDropdown } from "@/types/patient";
import { EditPatientDetailsButton } from "@/components/patient/EditPatientDetailsButton";

/** Free-text entries that mean "no known drug allergy". */
const NO_ALLERGY = /^(-|nil|none|no|nka|nkda|n\/?a)?$/i;

function parsePatientId(id: string | string[] | undefined) {
  if (typeof id !== "string") {
    return null;
  }

  const parsedId = Number.parseInt(id, 10);
  return Number.isNaN(parsedId) ? null : parsedId;
}

export default function PatientPage() {
  const router = useRouter();
  const patientId = parsePatientId(router.query.id);

  const { data: patient, isLoading } = trpc.patientsRouter.getById.useQuery(
    { id: patientId ?? 0 },
    { enabled: !!patientId },
  );

  const { data: visits, isLoading: visitsLoading } =
    trpc.visitsRouter.getByPatientId.useQuery(
      { patientId: patientId ?? 0 },
      { enabled: !!patientId },
    );

  if (!router.isReady || !patientId || isLoading) {
    return (
      <>
        <PageTitle title="Patient" />
        <PatientDetailSkeleton />
      </>
    );
  }

  if (!patient) {
    return (
      <div className="min-h-dvh flex-1 p-4 sm:p-6 lg:p-8">
        <PageTitle title="Patient not found" />
        <div className="w-full mx-auto">
          <Breadcrumbs
            items={[
              { label: "Home", href: paths.home() },
              { label: "Patients", href: paths.patient() },
              { label: "Not found" },
            ]}
          />
          <div className="rounded-lg border bg-card p-6">
            <h1 className="mb-2 text-xl font-semibold text-foreground">
              Patient not found
            </h1>
            <p className="text-sm text-muted-foreground">
              No patient exists for ID: {patientId}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const details = [
    { label: "ID", value: formatPatientId(patient.id) },
    {
      label: "Gender",
      value:
        genderDropdown.find((g) => g.value === patient.gender)?.label ??
        patient.gender,
    },
    { label: "Date of Birth", value: formatDate(patient.dateOfBirth) },
    { label: "Age", value: `${calculateAge(patient.dateOfBirth)} years` },
    {
      label: "Identification Number",
      value: patient.identificationNumber || "-",
    },
    { label: "Contact Number", value: patient.contactNo || "-" },
    { label: "POOR", value: patient.hasPoorCard ? "Yes" : "No" },
    { label: "BS2", value: patient.hasBS2Card ? "Yes" : "No" },
    { label: "Sabai Card", value: patient.hasSabaiCard ? "Yes" : "No" },
  ];
  const hasDrugAllergy = !NO_ALLERGY.test(patient.drugAllergy.trim());

  return (
    <div className="min-h-dvh flex-1 p-4 sm:p-6 lg:p-8">
      <PageTitle title="Patient" />
      <Breadcrumbs
        items={[
          { label: "Home", href: paths.home() },
          { label: "Patients", href: paths.patient() },
          { label: patient.name },
        ]}
      />
      <section className="rounded-lg border bg-card p-4 sm:p-6">
        <div className="flex items-center gap-4">
          <PatientPhoto pictureUrl={patient.patientImageUrl} size={64} />
          <h1 className="min-w-0 flex-1 text-xl font-semibold text-foreground sm:text-2xl">
            {patient.name}
          </h1>
          <EditPatientDetailsButton patient={patient} />
        </div>

        <p
          className={cn(
            "mt-4 rounded-md border px-3 py-2 text-sm",
            hasDrugAllergy
              ? "border-destructive/30 bg-destructive/5 text-destructive"
              : "text-muted-foreground",
          )}
        >
          <span className="font-medium">Drug allergy: </span>
          {patient.drugAllergy}
        </p>

        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-5">
          {details.map((detail) => (
            <div key={detail.label} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{detail.label}</dt>
              <dd className="text-sm font-medium wrap-break-word text-foreground tabular-nums">
                {detail.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-4 rounded-lg border bg-card">
        <h2 className="border-b px-4 py-3 text-base font-semibold text-foreground sm:px-6">
          Visit History
        </h2>

        {visitsLoading ? (
          <p className="px-4 py-4 text-sm text-muted-foreground sm:px-6">
            Loading visits...
          </p>
        ) : !visits || visits.length === 0 ? (
          <p className="px-4 py-4 text-sm text-muted-foreground sm:px-6">
            No visits recorded for this patient.
          </p>
        ) : (
          <ol className="divide-y">
            {visits.map((visit, index) => (
              <li
                key={visit.id}
                className="flex items-center justify-between gap-4 px-4 py-2.5 sm:px-6"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: visit.villageCodeColor }}
                  />
                  <p className="text-sm font-medium text-foreground">
                    Visit #{visits.length - index}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">
                    {visit.villageCodeName}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2 text-sm tabular-nums">
                  <p className="text-foreground">
                    {formatDate(visit.date, { timeZone: null })}
                  </p>
                  <p className="text-muted-foreground">
                    {formatVisitTime(visit.date)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

PatientPage.getLayout = (page: React.ReactNode) =>
  withDefaultLayout(<PatientTopMenuLayout>{page}</PatientTopMenuLayout>);
