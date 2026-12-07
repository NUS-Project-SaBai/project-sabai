import { useMemo } from "react";
import toast from "react-hot-toast";
import QueryStateView from "@/components/interactive/QueryStateView";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  KeyboardForm,
  SaveBar,
  SaveButton,
  useAppForm,
} from "@/components/form/app-form";
import {
  type StationFormApi,
  useFormChanged,
  useStationRecord,
} from "@/components/form/use-station-record";
import { DENTAL_SECTIONS } from "@/components/dental/sections";
import {
  ChiefComplaintSection,
  chiefComplaintDefaultValues,
} from "@/components/dental/ChiefComplaintSection";
import {
  type ClinicalExaminationFormValues,
  ClinicalExaminationSection,
  clinicalExaminationDefaultValues,
} from "@/components/dental/ClinicalExaminationSection";
import { DentalDiagnosisSection } from "@/components/dental/DentalDiagnosisSection";
import { DentalAttachments } from "@/components/dental/DentalAttachments";
import {
  DentalHistorySection,
  dentalHistoryDefaultValues,
} from "@/components/dental/DentalHistorySection";
import {
  DentalReferralSection,
  dentalReferralDefaultValues,
} from "@/components/dental/DentalReferralSection";
import { MouthPhotoSection } from "@/components/dental/MouthPhotoSection";
import {
  type DentalDiagnosisFormValues,
  toDentalConsultationFormValues,
  toDentalConsultationPayload,
} from "@/lib/mappers/dental.mapper";
import {
  RemarksSection,
  remarksDefaultValues,
} from "@/components/dental/RemarksSection";
import {
  TreatmentProvidedSection,
  treatmentProvidedDefaultValues,
} from "@/components/dental/TreatmentProvidedSection";
import type {
  ChiefComplaint,
  DentalFields,
  DentalHistory,
  DentalTreatment,
  DentalReferral,
  Remarks,
} from "@/lib/validation/dental";
import { blankToNull } from "@/lib/validation/text";
import { trpc, type RouterOutput } from "@/utils/trpc";

/** A saved record as the router returns it: with its diagnoses and mouth photo link. */
type DentalRecord = NonNullable<RouterOutput["dentalRouter"]["getByVisitId"]>;

type DentalColumnValues = DentalHistory &
  ChiefComplaint &
  ClinicalExaminationFormValues &
  DentalTreatment &
  DentalReferral &
  Remarks &
  Pick<DentalFields, "mouthPhotoFileId">;

type DentalConsultationFormValues = DentalColumnValues &
  DentalDiagnosisFormValues;

const columnDefaults: DentalColumnValues = {
  ...dentalHistoryDefaultValues,
  ...chiefComplaintDefaultValues,
  ...clinicalExaminationDefaultValues,
  ...treatmentProvidedDefaultValues,
  ...dentalReferralDefaultValues,
  ...remarksDefaultValues,
  mouthPhotoFileId: null,
};

const toFormValues = (
  record: DentalRecord | null,
): DentalConsultationFormValues =>
  toDentalConsultationFormValues(record, columnDefaults);

// Every field is sent on save, so a cleared input must become `null` to clear
// its column.
const normalizeTextColumns = (
  values: DentalConsultationFormValues,
): DentalConsultationFormValues => ({
  ...values,
  otherDentalHistory: blankToNull(values.otherDentalHistory),
  chiefComplaint: blankToNull(values.chiefComplaint),
  fluorideOperator: blankToNull(values.fluorideOperator),
  fluorideToothNumber: blankToNull(values.fluorideToothNumber),
  sealantOperator: blankToNull(values.sealantOperator),
  sealantToothNumber: blankToNull(values.sealantToothNumber),
  sdfOperator: blankToNull(values.sdfOperator),
  sdfToothNumber: blankToNull(values.sdfToothNumber),
  scalingOperator: blankToNull(values.scalingOperator),
  scalingToothNumber: blankToNull(values.scalingToothNumber),
  referralNotes: blankToNull(values.referralNotes),
  recommendedFacility: blankToNull(values.recommendedFacility),
  remarks: blankToNull(values.remarks),
});

function useDentalConsultationForm(
  defaultValues: DentalConsultationFormValues,
  onSubmit: (
    value: DentalConsultationFormValues,
    form: StationFormApi<DentalConsultationFormValues>,
  ) => void,
) {
  return useAppForm({
    defaultValues,
    onSubmit: ({ value, formApi }) => onSubmit(value, formApi),
  });
}

export type DentalConsultationFormApi = ReturnType<
  typeof useDentalConsultationForm
>;

/** Render with `key={visitId}` so the form resets when the visit changes. */
export function DentalConsultationForm({
  visitId,
  patientId,
}: {
  visitId: number;
  patientId: number;
}) {
  const query = trpc.dentalRouter.getByVisitId.useQuery({ visitId });

  return (
    <QueryStateView
      query={query}
      // `null` is "no dental record yet": a blank form that creates it.
      isEmpty={() => false}
      emptyMessage=""
      loadingMessage="Loading dental records..."
      errorMessage="Unable to load dental records for this visit. Please try again."
      onRetry={() => void query.refetch()}
    >
      {(record) => (
        <DentalConsultationFormBody
          visitId={visitId}
          patientId={patientId}
          loaded={record}
        />
      )}
    </QueryStateView>
  );
}

function DentalConsultationFormBody({
  visitId,
  patientId,
  loaded,
}: {
  visitId: number;
  patientId: number;
  loaded: DentalRecord | null;
}) {
  const utils = trpc.useUtils();
  const station = useStationRecord<
    DentalRecord,
    DentalConsultationFormValues
  >({
    loaded,
    toFormValues,
    onSaved: (saved) => {
      // Seed the cache so a second save updates instead of creating a
      // duplicate, then refetch it like the other stations.
      utils.dentalRouter.getByVisitId.setData({ visitId }, saved);
      void utils.dentalRouter.getByVisitId.invalidate({ visitId });
      toast.success("Dental consultation saved!");
    },
    errorMessage: "Failed to save dental consultation.",
    // Someone else saved this visit's record after this form loaded. The
    // reload loads it so the next save updates it, keeping what was typed.
    conflictMessage:
      "Someone else saved a dental record for this visit. Saving again will overwrite it with this form.",
    reload: () => void utils.dentalRouter.getByVisitId.invalidate({ visitId }),
  });
  const defaultValues = useMemo(
    () => toFormValues(station.record),
    [station.record],
  );
  const createMutation = trpc.dentalRouter.create.useMutation(
    station.mutationOptions,
  );
  const updateMutation = trpc.dentalRouter.update.useMutation(
    station.mutationOptions,
  );

  const form = useDentalConsultationForm(defaultValues, (value, formApi) =>
    station.submit({
      form: formApi,
      values: value,
      baseline: defaultValues,
      save: (record) => {
        const payload = toDentalConsultationPayload(
          normalizeTextColumns(value),
        );
        if (record) updateMutation.mutate({ id: record.id, ...payload });
        else createMutation.mutate({ visitId, ...payload });
      },
    }),
  );

  const isDirty = useFormChanged(form, defaultValues);

  return (
    <KeyboardForm
      onSubmit={form.handleSubmit}
      busy={station.saving}
      aria-label="Dental consultation"
    >
      <SectionJumpBar />
      <div className="flex flex-col gap-3">
        <DentalHistorySection form={form} />
        <ChiefComplaintSection form={form} />
        <DentalAttachments patientId={patientId} visitId={visitId} />
        <MouthPhotoSection
          form={form}
          patientId={patientId}
          saved={station.record}
        />
        <ClinicalExaminationSection form={form} />
        <DentalDiagnosisSection form={form} />
        <TreatmentProvidedSection form={form} />
        <DentalReferralSection form={form} />
        <RemarksSection form={form} />
      </div>
      <SaveBar dirty={isDirty} status={station.status}>
        <Button
          type="button"
          variant="outline"
          disabled={!isDirty || station.saving}
          onClick={() => form.reset()}
          aria-label="Reset Form"
        >
          <RotateCcw aria-hidden="true" />
          <span>
            Reset<span className="max-sm:hidden"> form</span>
          </span>
        </Button>
        <SaveButton label="Save Dental Consultation" saving={station.saving}>
          <span>
            Save<span className="max-sm:hidden"> dental consultation</span>
          </span>
        </SaveButton>
      </SaveBar>
    </KeyboardForm>
  );
}

/** Section links that stick under the app bar; scrolls sideways on phones. */
function SectionJumpBar() {
  return (
    <nav
      aria-label="Dental consultation sections"
      className="sticky top-[var(--app-header-h)] z-20 mb-3 flex gap-px overflow-x-auto border border-border bg-band"
    >
      {DENTAL_SECTIONS.map((section, index) => (
        <a
          key={section.id}
          href={`#${section.id}`}
          className="flex shrink-0 items-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap text-chrome hover:bg-accent focus-visible:bg-accent touch:py-3 touch:text-sm"
        >
          <span aria-hidden className="text-muted-foreground tabular-nums">
            {index + 1}
          </span>
          {section.tab}
        </a>
      ))}
    </nav>
  );
}
