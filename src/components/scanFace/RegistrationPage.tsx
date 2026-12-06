import { useEffect } from "react";
import { useForm, FormProvider } from "react-hook-form";
import toast from "react-hot-toast";
import { trpc } from "@/utils/trpc";
import { RHFInput } from "@/components/interactive/RHF/RHFInput";
import { RHFDropdown } from "@/components/interactive/RHF/RHFDropdown";
import { RHFRadio, yesNoOptions } from "@/components/interactive/RHF/RHFRadio";
import { Mode } from "@/types/scan";
import { useVillageCode } from "@/lib/context/VillageCodeContext";
import { Button } from "@/components/interactive/Button/Button";
import { calculateAge } from "@/lib/utils/patient";
import { isFutureDate } from "@/lib/utils/date";
import { genderDropdown, type Gender } from "@/types/patient";
import {
  PEDIATRIC_AGE_THRESHOLD,
  SCOLIOSIS_OPTIONS,
  PUBERTY_ITEMS_BY_GENDER,
  ALL_PUBERTY_ITEMS,
  type PubertyPayload,
} from "./constants";

/** Builds the puberty fields to submit, limited to the patient's gender. */
function toPubertyPayload(data: PatientForm): PubertyPayload {
  const payload: PubertyPayload = {};
  for (const { flag, age } of PUBERTY_ITEMS_BY_GENDER[data.gender] ?? []) {
    payload[flag] = data[flag] ?? undefined;
    const ageValue = data[age];
    if (data[flag] === true && ageValue) {
      payload[age] = parseInt(ageValue, 10);
    }
  }
  return payload;
}

export type PatientForm = {
  name: string;
  identificationNumber: string;
  contactNo: string;
  gender: Gender;
  drugAllergy: string;
  dateOfBirth: string;
  hasPoorCard: boolean;
  hasBS2Card: boolean;
  hasSabaiCard: boolean;
  scoliosis?: "normal" | "abnormal" | "";
  // Yes/no radios hold true / false, or null when unanswered
  pallor?: boolean | null;
  // Puberty (male)
  voiceChange?: boolean | null;
  voiceChangeAge?: string;
  pubarche?: boolean | null;
  pubarcheAge?: string;
  testicularGrowth?: boolean | null;
  testicularGrowthAge?: string;
  // Puberty (female)
  menarche?: boolean | null;
  menarcheAge?: string;
  thelarche?: boolean | null;
  thelarcheAge?: string;
};

export default function RegistrationPage({
  imgDetails,
  setImgDetails,
  setMode,
}: {
  imgDetails: string | null;
  setImgDetails: React.Dispatch<React.SetStateAction<string | null>>;
  setMode: React.Dispatch<React.SetStateAction<Mode>>;
}) {
  const form = useForm<PatientForm>();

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

  const handleSubmit = async (data: PatientForm) => {
    if (!imgDetails) {
      toast.error("Please capture a face image before submitting.");
      return;
    }

    if (!selectedVillageCodeId) {
      toast.error("Please select a village code before submitting.");
      return;
    }

    createMutation.mutate(
      {
        name: data.name,
        identificationNumber: data.identificationNumber,
        contactNo: data.contactNo,
        gender: data.gender,
        drugAllergy: data.drugAllergy,
        dateOfBirth: data.dateOfBirth,
        hasPoorCard: data.hasPoorCard,
        hasBS2Card: data.hasBS2Card,
        hasSabaiCard: data.hasSabaiCard,
        patientImage: imgDetails,
        villageCodeId: selectedVillageCodeId,
        ...(isPediatric && {
          scoliosis: data.scoliosis || undefined,
          pallor: data.pallor ?? undefined,
          ...toPubertyPayload(data),
        }),
      },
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
          <RHFInput name="name" label="Name" type="text" isRequired />
          <RHFInput
            name="identificationNumber"
            label="Identification Number"
            type="text"
            isRequired
          />
          <RHFInput
            name="contactNo"
            label="Contact Number"
            type="text"
            isRequired
          />
          <RHFDropdown
            name="gender"
            label="Gender"
            dropdownOptions={genderDropdown}
            isRequired
          />
          <RHFInput
            name="drugAllergy"
            label="Drug Allergy"
            type="text"
            isRequired
          />
          <RHFInput
            name="dateOfBirth"
            label="Date of Birth"
            type="date"
            isRequired
            registerOptions={{
              validate: (value: string) =>
                !isFutureDate(value) || "Date of Birth cannot be in the future",
            }}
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
                        registerOptions={{
                          max: {
                            value: patientAge,
                            message: `${ageLabel} cannot exceed patient's age (${patientAge})`,
                          },
                        }}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="rounded-lg border border-gray-200 bg-gray-50 divide-y divide-gray-200">
            <RHFInput
              name="hasPoorCard"
              label="Has POOR Card?"
              type="checkbox"
            />
            <RHFInput name="hasBS2Card" label="Has BS2 Card?" type="checkbox" />
            <RHFInput
              name="hasSabaiCard"
              label="Has Sabai Card?"
              type="checkbox"
            />
          </div>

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
