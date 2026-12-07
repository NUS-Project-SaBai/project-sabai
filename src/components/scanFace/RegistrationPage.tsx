import { useEffect } from "react";
import { useForm, FormProvider } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import { trpc } from "@/utils/trpc";
import { RHFInput } from "@/components/interactive/RHF/RHFInput";
import { RHFDropdown } from "@/components/interactive/RHF/RHFDropdown";
import { RHFRadio, yesNoOptions } from "@/components/interactive/RHF/RHFRadio";
import { RHFTextArea } from "@/components/interactive/RHF/RHFTextArea";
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
import {
  PEDIATRIC_AGE_THRESHOLD,
  SCOLIOSIS_OPTIONS,
  PUBERTY_ITEMS_BY_GENDER,
  ALL_PUBERTY_ITEMS,
} from "./constants";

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

  const dobValue = form.watch("dateOfBirth");
  const genderValue = form.watch("gender");
  const pubertyValues = form.watch(ALL_PUBERTY_ITEMS.map((item) => item.flag));
  const pubertyKey = pubertyValues.join("|");

  // Puberty items depend on gender, and each age is only valid when its
  // milestone is true. Clear stale values so they aren't kept in the form
  // after the gender or the milestone answer changes.
  useEffect(() => {
    const activeItems = genderValue ? PUBERTY_ITEMS_BY_GENDER[genderValue] : [];
    for (const item of ALL_PUBERTY_ITEMS) {
      const isActive = activeItems.includes(item);
      if (!isActive && form.getValues(item.flag) != null) {
        form.setValue(item.flag, null);
      }
      if (
        (!isActive || form.getValues(item.flag) !== true) &&
        form.getValues(item.age) !== undefined
      ) {
        form.setValue(item.age, undefined);
      }
    }
  }, [genderValue, pubertyKey, form]);

  // Use "T00:00:00" to parse as local time — plain "YYYY-MM-DD" is parsed as
  // UTC midnight, which produces wrong age near the 18th-birthday boundary for
  // users west of UTC.
  const patientAge = dobValue
    ? calculateAge(new Date(dobValue + "T00:00:00"))
    : undefined;

  const isPediatric =
    patientAge !== undefined && patientAge < PEDIATRIC_AGE_THRESHOLD;

  const pubertyItems = genderValue ? PUBERTY_ITEMS_BY_GENDER[genderValue] : [];

  const handleSubmit = (data: PatientRegistrationValues) => {
    if (!imgDetails) {
      toast.error("Please capture a face image before submitting.");
      return;
    }

    if (!selectedVillageCodeId) {
      toast.error("Please select a village code before submitting.");
      return;
    }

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
          <RHFTextArea
            name="registrationRemarks"
            label="Registration Remarks"
            textAreaRows={3}
          />
          {isPediatric && (
            <div className="rounded-lg border border-gray-500 p-4 space-y-4">
              <p className="text-sm font-semibold">Child Vitals</p>
              <RHFDropdown
                name="scoliosis"
                label="Scoliosis"
                dropdownOptions={SCOLIOSIS_OPTIONS}
              />
              <RHFRadio
                name="pallor"
                label="Pallor"
                radioOptions={yesNoOptions}
                inline
              />
              <div className="space-y-4">
                <p className="text-sm font-semibold">Puberty</p>
                {pubertyItems.length === 0 && (
                  <p className="text-sm text-gray-500">
                    Select a gender to screen for puberty.
                  </p>
                )}
                {pubertyItems.map(({ flag, age, label, ageLabel }) => (
                  <div key={flag} className="space-y-4">
                    <RHFRadio
                      name={flag}
                      label={label}
                      radioOptions={yesNoOptions}
                      inline
                    />
                    {form.watch(flag) === true && (
                      <RHFInput
                        name={age}
                        label={ageLabel}
                        type="number"
                        min={1}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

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
