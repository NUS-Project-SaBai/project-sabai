import { useForm, FormProvider } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import { trpc } from "@/utils/trpc";
import { Mode } from "@/types/scan";
import { useVillageCode } from "@/lib/context/VillageCodeContext";
import { Button } from "@/components/interactive/Button/Button";
import { calculateAge } from "@/lib/utils/patient";
import {
  patientRegistrationSchema,
  blankPatientRegistration,
  type PatientRegistrationValues,
} from "@/lib/validation/patients";
import { toPatientCreateInput } from "@/lib/mappers/patient.mapper";
import { PatientDemographicsFields } from "@/components/patient/PatientDemographicsFields";
import { PatientRegistrationFields } from "@/components/patient/PatientRegistrationFields";
import { PEDIATRIC_AGE_THRESHOLD } from "./constants";

export default function RegistrationPage({
  imgDetails,
  setImgDetails,
  setMode,
}: {
  imgDetails: string | null;
  setImgDetails: React.Dispatch<React.SetStateAction<string | null>>;
  setMode: React.Dispatch<React.SetStateAction<Mode>>;
}) {
  const form = useForm<PatientRegistrationValues>({
    resolver: zodResolver(patientRegistrationSchema),
    defaultValues: blankPatientRegistration,
  });

  const utils = trpc.useUtils();
  const createMutation = trpc.patientsRouter.create.useMutation({
    onSuccess() {
      void utils.patientsRouter.invalidate();
    },
  });

  const { selectedVillageCodeId } = useVillageCode();

  const handleSubmit = (data: PatientRegistrationValues) => {
    if (!imgDetails) {
      toast.error("Please capture a face image before submitting.");
      return;
    }

    if (!selectedVillageCodeId) {
      toast.error("Please select a village code before submitting.");
      return;
    }

    // Use "T00:00:00" to parse as local time — plain "YYYY-MM-DD" is parsed as
    // UTC midnight, which produces wrong age near the 18th-birthday boundary.
    const patientAge = calculateAge(new Date(data.dateOfBirth + "T00:00:00"));
    const isPediatric = patientAge < PEDIATRIC_AGE_THRESHOLD;

    createMutation.mutate(
      toPatientCreateInput(data, {
        patientImage: imgDetails,
        villageCodeId: selectedVillageCodeId,
        pediatric: isPediatric,
      }),
      {
        onSuccess() {
          toast.success("Patient created successfully!");
          setImgDetails(null);
          form.reset();
        },
        onError(error) {
          console.error("Error creating patient:", error);
          toast.error("Failed to create patient. Please try again.");
        },
      },
    );
  };

  return (
    <>
      <FormProvider {...form}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            form.handleSubmit(handleSubmit)(e);
          }}
          className="space-y-4"
        >
          <PatientDemographicsFields />
          <PatientRegistrationFields />

          {/* Submit Button */}
          <div className="flex gap-3 mt-6 justify-center">
            <Button
              type="submit"
              disabled={createMutation.isPending}
              colour="emerald"
              title={
                createMutation.isPending
                  ? "Creating new patient..."
                  : "Create New Patient"
              }
            />
          </div>
        </form>
      </FormProvider>
      <div className="flex gap-3 mt-6 justify-center">
        <Button
          onClick={() => setMode(Mode.MATCHING)}
          colour="indigo"
          title="Match Instead"
        />
      </div>
    </>
  );
}
