import { useState } from "react";
import { WebcamInput } from "@/components/interactive/inputs/WebcamInput";
import toast from "react-hot-toast";
import { trpc, RouterOutput } from "@/utils/trpc";
import { Button } from "@/components/interactive/Button/Button";
import { toDateInputValue } from "@/lib/utils/date";
import { useAppForm } from "@/components/form/app-form";
import {
  patientDemographicsSchema,
  type PatientDemographicsValues,
} from "@/lib/validation/patients";
import { toPatientUpdateInput } from "@/lib/mappers/patient.mapper";
import { PatientDemographicsFields } from "@/components/patient/PatientDemographicsFields";

type Patient = NonNullable<RouterOutput["patientsRouter"]["getById"]>;

export default function EditPatientForm({
  patient,
  onSuccess,
}: {
  patient: Patient;
  onSuccess?: () => void;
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
  const updateMutation = trpc.patientsRouter.update.useMutation({
    onSuccess() {
      // Only the roster and this patient's page show edited details.
      void Promise.all([
        utils.patientsRouter.getById.invalidate({ id: patient.id }),
        utils.patientsRouter.listWithLatestVisit.invalidate(),
      ]);
    },
  });

  const handleSubmit = (data: PatientDemographicsValues) => {
    // A new capture is a data URL; the prefilled photo is a remote URL.
    const isNewPhoto = imageDetails?.startsWith("data:") ?? false;

    updateMutation.mutate(
      {
        ...toPatientUpdateInput(data, patient.id),
        ...(isNewPhoto ? { patientImage: imageDetails! } : {}),
      },
      {
        onSuccess() {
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
        },
      },
    );
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        form.handleSubmit();
      }}
      className="space-y-4"
    >
      <PatientDemographicsFields form={form} />
      <WebcamInput
        imageDetails={imageDetails}
        setImageDetails={setImageDetails}
      />

      <div className="flex gap-3 mt-6 justify-center">
        <Button
          type="submit"
          disabled={updateMutation.isPending}
          colour="emerald"
          title={updateMutation.isPending ? "Saving..." : "Save Changes"}
        />
      </div>
    </form>
  );
}
