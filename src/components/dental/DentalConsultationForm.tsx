import { FormProvider, useForm } from "react-hook-form";
import toast from "react-hot-toast";
import LoadingSpinner from "@/components/LoadingSpinner";
import { Button } from "@/components/interactive/Button/Button";
import {
  ChiefComplaintSection,
  chiefComplaintDefaultValues,
} from "@/components/dental/ChiefComplaintSection";
import {
  DentalHistorySection,
  dentalHistoryDefaultValues,
} from "@/components/dental/DentalHistorySection";
import { MouthPhotoSection } from "@/components/dental/MouthPhotoSection";
import type {
  ChiefComplaint,
  DentalFields,
  DentalHistory,
} from "@/lib/validation/dental";
import { trpc, type RouterOutput } from "@/utils/trpc";

type DentalRecord = NonNullable<RouterOutput["dentalRouter"]["getByVisitId"]>;

// Extend with each new section's values as the remaining sections are built.
type DentalConsultationFormValues = DentalHistory &
  ChiefComplaint &
  Pick<DentalFields, "mouthPhotoFileId">;

const defaultValues: DentalConsultationFormValues = {
  ...dentalHistoryDefaultValues,
  ...chiefComplaintDefaultValues,
  mouthPhotoFileId: null,
};

/**
 * Form values share the record's column types, so loading a record is just
 * picking the form's columns from it (missing ones fall back to the default).
 */
const toFormValues = (
  record: DentalRecord | null,
): DentalConsultationFormValues =>
  record
    ? (Object.fromEntries(
        Object.entries(defaultValues).map(([key, fallback]) => [
          key,
          record[key as keyof DentalConsultationFormValues] ?? fallback,
        ]),
      ) as DentalConsultationFormValues)
    : defaultValues;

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
      methods.reset(toFormValues(saved));
      toast.success("Dental consultation saved!");
    },
    onError: () => {
      toast.error("Failed to save dental consultation.");
    },
  };
  const createMutation = trpc.dentalRouter.create.useMutation(mutationOptions);
  const updateMutation = trpc.dentalRouter.update.useMutation(mutationOptions);

  const onSubmit = (values: DentalConsultationFormValues) => {
    if (!isDirty) {
      toast("No form field changed!");
      return;
    }
    if (record) {
      updateMutation.mutate({ id: record.id, ...values });
    } else {
      createMutation.mutate({ visitId, ...values });
    }
  };

  return (
    <FormProvider {...methods}>
      <form onSubmit={methods.handleSubmit(onSubmit)} className="space-y-6">
        <DentalHistorySection />
        <ChiefComplaintSection />
        <MouthPhotoSection patientId={patientId} saved={record} />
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
