import { FormProvider, useForm } from "react-hook-form";
import toast from "react-hot-toast";
import LoadingSpinner from "@/components/LoadingSpinner";
import { Button } from "@/components/interactive/Button/Button";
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
import { trpc, type RouterOutput } from "@/utils/trpc";

/** A saved record as the router returns it: with its diagnoses and mouth photo link. */
type DentalRecord = NonNullable<RouterOutput["dentalRouter"]["getByVisitId"]>;

// Extend with each new section's values as the remaining sections are built.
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
      <div className="p-8 text-center font-semibold text-red-500">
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
  const methods = useForm<DentalConsultationFormValues>({
    defaultValues: toFormValues(record),
  });
  // Read during render: RHF only tracks formState fields that are subscribed.
  const { isDirty } = methods.formState;
  const utils = trpc.useUtils();

  const mutationOptions = {
    onSuccess: (saved: DentalRecord) => {
      // Write the saved row straight into the cache so a second save updates
      // this record instead of creating a duplicate while a refetch is pending.
      utils.dentalRouter.getByVisitId.setData({ visitId }, saved);
      if (saved.referredFor && saved.referredFor !== "not referred") {
        void utils.referralRouter.invalidate();
      }
      methods.reset(toFormValues(saved));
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
  const updateMutation = trpc.dentalRouter.update.useMutation({
    ...mutationOptions,
    onError: (error) => {
      if (error.data?.code === "CONFLICT") {
        toast.error(error.message);
        return;
      }
      mutationOptions.onError();
    },
  });

  const onSubmit = (values: DentalConsultationFormValues) => {
    if (!isDirty) {
      toast("No form field changed!");
      return;
    }
    const payload = toDentalConsultationPayload(values);
    if (record) {
      updateMutation.mutate({ id: record.id, ...payload });
    } else {
      createMutation.mutate({ visitId, ...payload });
    }
  };

  return (
    <FormProvider {...methods}>
      <form onSubmit={methods.handleSubmit(onSubmit)} className="space-y-6">
        <DentalHistorySection />
        <ChiefComplaintSection />
        <DentalAttachments patientId={patientId} visitId={visitId} />
        <MouthPhotoSection patientId={patientId} saved={record} />
        <ClinicalExaminationSection />
        <DentalDiagnosisSection />
        <TreatmentProvidedSection />
        <DentalReferralSection />
        <RemarksSection />
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <Button
            title="Reset Form"
            colour="indigo"
            variant="outline"
            onClick={() => methods.reset()}
          />
          <Button
            type="submit"
            title="Save Dental Consultation"
            colour="emerald"
            loading={createMutation.isPending || updateMutation.isPending}
          />
        </div>
      </form>
    </FormProvider>
  );
}
