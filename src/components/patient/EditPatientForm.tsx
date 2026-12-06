import { useState } from "react";
import { WebcamInput } from "@/components/interactive/inputs/WebcamInput";
import toast from "react-hot-toast";
import { trpc, RouterOutput } from "@/utils/trpc";
import { Button } from "@/components/ui/button";
import { toDateInputValue } from "@/lib/utils/date";
import { useAppForm } from "@/components/form/app-form";
import {
  patientDemographicsSchema,
  type PatientDemographicsValues,
} from "@/lib/validation/patients";
import { toPatientUpdateInput } from "@/lib/mappers/patient.mapper";
import { PatientDemographicsFields } from "@/components/patient/PatientDemographicsFields";

type Patient = NonNullable<RouterOutput["patientsRouter"]["getById"]>;

/**
 * Edits a patient's demographics and (optionally) photo. Reports the save to
 * its dialog: `onSaving` when the request is sent, then `onSuccess` or
 * `onFailed`, so the dialog can stay open while saving.
 */
export default function EditPatientForm({
  patient,
  onSuccess,
  onSaving,
  onFailed,
}: {
  patient: Patient;
  onSuccess?: () => void;
  onSaving?: () => void;
  onFailed?: () => void;
}) {
  const form = useAppForm({
    defaultValues: {
      name: patient.name,
      identificationNumber: patient.identificationNumber ?? "",
      contactNo: patient.contactNo ?? "",
      gender: patient.gender,
      drugAllergy: patient.drugAllergy,
      dateOfBirth: toDateInputValue(patient.dateOfBirth),
      hasPoorCard: patient.hasPoorCard,
      hasBS2Card: patient.hasBS2Card,
      hasSabaiCard: patient.hasSabaiCard,
    },
    validators: { onChange: patientDemographicsSchema },
    onSubmit: ({ value }) => handleSubmit(value),
  });

  const [imageDetails, setImageDetails] = useState<string | null>(
    patient.patientImageUrl,
  );

  const utils = trpc.useUtils();
  // Outcome handlers on the hook, not the call, so the toast and the
  // dialog's update run even if the form is gone by the time it answers.
  const updateMutation = trpc.patientsRouter.update.useMutation({
    onSuccess() {
      // Only the roster and this patient's page show edited details.
      void Promise.all([
        utils.patientsRouter.getById.invalidate({ id: patient.id }),
        utils.patientsRouter.listWithLatestVisit.invalidate(),
      ]);
      toast.success("Patient details updated successfully!");
      onSuccess?.();
    },
    onError(error) {
      console.error("Error updating patient:", error);
      // A CONFLICT (duplicate ID) message is safe to show.
      toast.error(
        error.data?.code === "CONFLICT"
          ? error.message
          : "Failed to update patient. Please try again.",
      );
      onFailed?.();
    },
  });

  const handleSubmit = (data: PatientDemographicsValues) => {
    if (updateMutation.isPending) return;
    // A new capture is a data URL; the prefilled photo is a remote URL.
    const isNewPhoto = imageDetails?.startsWith("data:") ?? false;

    onSaving?.();
    updateMutation.mutate({
      ...toPatientUpdateInput(data, patient.id),
      ...(isNewPhoto ? { patientImage: imageDetails! } : {}),
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        form.handleSubmit();
      }}
      className="flex flex-col gap-3"
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_13rem] md:items-start">
        <PatientDemographicsFields form={form} />
        <div className="mx-auto w-full max-w-52">
          <WebcamInput
            imageDetails={imageDetails}
            setImageDetails={setImageDetails}
            size={208}
            required={false}
            // Optional photo: the camera waits for "Take Photo" / "Retake".
            autoStart={false}
            locked={updateMutation.isPending}
          />
        </div>
      </div>

      <div className="flex justify-end border-t border-border pt-3">
        <Button
          type="submit"
          disabled={updateMutation.isPending}
          className="max-sm:w-full"
        >
          {updateMutation.isPending ? "Saving..." : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}
