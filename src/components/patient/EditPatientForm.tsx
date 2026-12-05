import { useForm, FormProvider } from "react-hook-form";
import { useState } from "react";
import { WebcamInput } from "@/components/interactive/inputs/WebcamInput";
import toast from "react-hot-toast";
import { trpc, RouterOutput } from "@/utils/trpc";
import { Button } from "@/components/interactive/Button/Button";
import { toDateInputValue } from "@/lib/utils/date";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  patientDemographicsSchema,
  type PatientDemographicsValues,
} from "@/lib/validation/patients";
import { toPatientUpdateInput } from "@/lib/mappers/patient.mapper";
import { PatientDemographicsFields } from "@/components/patient/PatientDemographicsFields";

type Patient = NonNullable<RouterOutput["patientsRouter"]["getById"]>;

/**
 * Reusable form for editing an existing patient's  details. Prefills
 * from the given patient and persists via `patientsRouter.update`. Supports
 * re-capturing the patient's photo; the new image is only sent when the user
 * actually retakes it, otherwise the existing photo is left untouched.
 */
export default function EditPatientForm({
  patient,
  onSuccess,
}: {
  patient: Patient;
  onSuccess?: () => void;
}) {
  const form = useForm<PatientDemographicsValues>({
    resolver: zodResolver(patientDemographicsSchema),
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
  });

  const [imageDetails, setImageDetails] = useState<string | null>(
    patient.patientImageUrl,
  );

  const utils = trpc.useUtils();
  const updateMutation = trpc.patientsRouter.update.useMutation({
    onSuccess() {
      // The roster and this patient's detail view are the only consumers of an
      // edit; refetch them instead of every patientsRouter query.
      void Promise.all([
        utils.patientsRouter.getById.invalidate({ id: patient.id }),
        utils.patientsRouter.listWithLatestVisit.invalidate(),
      ]);
    },
  });

  const handleSubmit = (data: PatientDemographicsValues) => {
    // A freshly captured photo is a base64 data URL; the prefilled value is a
    // remote Cloudinary URL. Only send patientImage when it's a new capture.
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
          // Surface a known conflict (duplicate ID) directly; fall back to a
          // generic message otherwise.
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
    <FormProvider {...form}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          form.handleSubmit(handleSubmit)(e);
        }}
        className="space-y-4"
      >
        <PatientDemographicsFields />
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
    </FormProvider>
  );
}
