import { useMemo } from "react";
import toast from "react-hot-toast";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useSelector } from "@tanstack/react-form";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  KeyboardForm,
  SaveBar,
  SaveButton,
  useAppForm,
} from "@/components/form/app-form";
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
  onSubmit: (value: DentalConsultationFormValues, isDirty: boolean) => void,
) {
  return useAppForm({
    defaultValues,
    onSubmit: ({ value, formApi }) => onSubmit(value, formApi.state.isDirty),
  });
}

export type DentalConsultationFormApi = ReturnType<
  typeof useDentalConsultationForm
>;

/**
 * Loads and saves the dental consultation for one visit. Render it with
 * `key={visitId}` so switching visits remounts it with that visit's record
 * instead of carrying over the previous visit's form state.
 */
export function DentalConsultationForm({
  visitId,
  patientId,
}: {
  visitId: number;
  patientId: number;
}) {
  const dentalQuery = trpc.dentalRouter.getByVisitId.useQuery({ visitId });

  if (dentalQuery.isLoading) {
    return (
      <LoadingSpinner message="Loading dental records..." className="p-12" />
    );
  }
  if (dentalQuery.isError) {
    return (
      <div
        role="alert"
        className="border border-destructive/40 bg-destructive/10 p-4 text-center font-semibold text-destructive"
      >
        Unable to load dental records for this visit. Please try again.
      </div>
    );
  }

  return (
    <DentalConsultationFormBody
      visitId={visitId}
      patientId={patientId}
      record={dentalQuery.data ?? null}
    />
  );
}

function DentalConsultationFormBody({
  visitId,
  patientId,
  record,
}: {
  visitId: number;
  patientId: number;
  record: DentalRecord | null;
}) {
  const defaultValues = useMemo(() => toFormValues(record), [record]);
  const utils = trpc.useUtils();

  const mutationOptions = {
    onSuccess: (saved: DentalRecord) => {
      // Write the saved row straight into the cache so a second save updates
      // this record instead of creating a duplicate while a refetch is pending.
      utils.dentalRouter.getByVisitId.setData({ visitId }, saved);
      form.reset(toFormValues(saved));
      toast.success("Dental consultation saved!");
    },
    onError: () => {
      toast.error("Failed to save dental consultation.");
    },
  };
  const createMutation = trpc.dentalRouter.create.useMutation({
    ...mutationOptions,
    onError: (error) => {
      if (error.data?.code !== "CONFLICT") {
        mutationOptions.onError();
        return;
      }
      // Someone else saved this visit's record after this form loaded. Load it
      // so the next save updates that record, keeping what was typed here.
      utils.dentalRouter.getByVisitId.invalidate({ visitId });
      toast.error(
        "Someone else saved a dental record for this visit. Saving again will overwrite it with this form.",
      );
    },
  });
  const updateMutation = trpc.dentalRouter.update.useMutation(mutationOptions);

  const form = useDentalConsultationForm(defaultValues, (value, isDirty) => {
    if (!isDirty) {
      toast("No form field changed!");
      return;
    }
    const payload = toDentalConsultationPayload(normalizeTextColumns(value));
    if (record) {
      updateMutation.mutate({ id: record.id, ...payload });
    } else {
      createMutation.mutate({ visitId, ...payload });
    }
  });

  const isDirty = useSelector(form.store, (state) => state.isDirty);
  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <KeyboardForm onSubmit={form.handleSubmit} aria-label="Dental consultation">
      <SectionJumpBar />
      <div className="flex flex-col gap-3">
        <DentalHistorySection form={form} />
        <ChiefComplaintSection form={form} />
        <DentalAttachments patientId={patientId} visitId={visitId} />
        <MouthPhotoSection form={form} patientId={patientId} saved={record} />
        <ClinicalExaminationSection form={form} />
        <DentalDiagnosisSection form={form} />
        <TreatmentProvidedSection form={form} />
        <DentalReferralSection form={form} />
        <RemarksSection form={form} />
      </div>
      <SaveBar dirty={isDirty}>
        <Button
          type="button"
          variant="outline"
          disabled={!isDirty}
          onClick={() => form.reset()}
          aria-label="Reset Form"
        >
          <RotateCcw aria-hidden="true" />
          <span>
            Reset<span className="max-sm:hidden"> form</span>
          </span>
        </Button>
        <SaveButton label="Save Dental Consultation" saving={isSaving}>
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
