import { useEffect, useId } from "react";
import { useSelector } from "@tanstack/react-form";
import toast from "react-hot-toast";
import { trpc } from "@/utils/trpc";
import { useAppForm } from "@/components/form/app-form";
import { useFieldContext } from "@/components/form/form-context";
import { IsRequiredStar } from "@/components/IsRequiredStar";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Mode } from "@/types/scan";
import { useVillageCode } from "@/lib/context/VillageCodeContext";
import { Button } from "@/components/interactive/Button/Button";
import { calculateAge } from "@/lib/utils/patient";
import {
  patientRegistrationSchema,
  blankPatientDemographics,
  type PatientRegistrationValues,
} from "@/lib/validation/patients";
import { toPatientCreateInput } from "@/lib/mappers/patient.mapper";
import { PatientDemographicsFields } from "@/components/patient/PatientDemographicsFields";
import { PEDIATRIC_AGE_THRESHOLD } from "@/lib/constants/patients";
import {
  ALL_PUBERTY_ITEMS,
  PUBERTY_ITEMS_BY_GENDER,
} from "@/lib/constants/puberty";
import type { DropdownOption } from "@/components/form/app-form";

const SCOLIOSIS_OPTIONS: DropdownOption[] = [
  { label: "Normal", value: "normal" },
  { label: "Abnormal", value: "abnormal" },
];

const YES_NO_OPTIONS = [
  { label: "Yes", value: true },
  { label: "No", value: false },
] as const;

// The shared `RadioGroupField` only holds strings; these answers are booleans.
function YesNoRadioField({ label }: { label: string }) {
  const field = useFieldContext<boolean | null>();
  const errors = useSelector(field.store, (state) => state.meta.errors);
  const id = useId();
  const errorId = `${id}-error`;
  const hasError = errors.length > 0;
  const messages = errors
    .map((error) =>
      typeof error === "string"
        ? error
        : (error as { message?: string } | undefined)?.message,
    )
    .filter(Boolean) as string[];

  return (
    <div className="flex flex-col gap-2">
      <label id={`${id}-label`}>
        {label}
        <IsRequiredStar isRequired={false} />
      </label>
      <RadioGroup
        id={id}
        aria-labelledby={`${id}-label`}
        aria-invalid={hasError}
        aria-describedby={hasError ? errorId : undefined}
        value={field.state.value == null ? "" : String(field.state.value)}
        onValueChange={(value) => field.handleChange(value === "true")}
        onBlur={field.handleBlur}
        className="flex flex-col gap-2"
      >
        {YES_NO_OPTIONS.map((option) => (
          <label
            key={option.label}
            className="flex min-h-11 cursor-pointer items-center gap-3 text-base"
          >
            <RadioGroupItem value={String(option.value)} />
            {option.label}
          </label>
        ))}
      </RadioGroup>
      {messages.length > 0 && (
        <p id={errorId} className="mt-1 text-sm text-red-700">
          {messages.join(", ")}
        </p>
      )}
    </div>
  );
}

export default function RegistrationPage({
  imgDetails,
  setImgDetails,
  setMode,
}: {
  imgDetails: string | null;
  setImgDetails: React.Dispatch<React.SetStateAction<string | null>>;
  setMode: React.Dispatch<React.SetStateAction<Mode>>;
}) {
  // Gender and the child vitals start unanswered; the schema rejects missing
  // required answers on submit.
  const defaultValues = {
    ...blankPatientDemographics,
    scoliosis: "",
    pallor: undefined,
    voiceChange: undefined,
    voiceChangeAge: undefined,
    pubarche: undefined,
    pubarcheAge: undefined,
    menarche: undefined,
    menarcheAge: undefined,
    thelarche: undefined,
    thelarcheAge: undefined,
  } as PatientRegistrationValues;

  const form = useAppForm({
    defaultValues,
    validators: { onChange: patientRegistrationSchema },
    onSubmit: ({ value }) => handleSubmit(value),
  });

  const utils = trpc.useUtils();
  const createMutation = trpc.patientsRouter.create.useMutation({
    onSuccess() {
      void utils.patientsRouter.invalidate();
    },
  });

  const { selectedVillageCodeId } = useVillageCode();

  const dobValue = useSelector(form.store, (state) => state.values.dateOfBirth);
  const genderValue = useSelector(form.store, (state) => state.values.gender);
  const pubertyValues = useSelector(form.store, (state) =>
    ALL_PUBERTY_ITEMS.map((item) => state.values[item.flag]),
  );
  const pubertyKey = pubertyValues.join("|");

  // Clear puberty answers that no longer apply after the gender or a milestone
  // answer changes.
  useEffect(() => {
    const activeItems = genderValue ? PUBERTY_ITEMS_BY_GENDER[genderValue] : [];
    for (const item of ALL_PUBERTY_ITEMS) {
      const isActive = activeItems.includes(item);
      if (!isActive && form.getFieldValue(item.flag) != null) {
        form.setFieldValue(item.flag, undefined);
      }
      if (
        (!isActive || form.getFieldValue(item.flag) !== true) &&
        form.getFieldValue(item.age) !== undefined
      ) {
        form.setFieldValue(item.age, undefined);
      }
    }
  }, [genderValue, pubertyKey, form]);

  // "T00:00:00" parses as local time; a bare "YYYY-MM-DD" is UTC midnight,
  // which is off by a day west of UTC.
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
      <form
        onSubmit={(e) => {
          e.preventDefault();
          form.handleSubmit();
        }}
        className="space-y-4"
      >
        <PatientDemographicsFields form={form} />
        {isPediatric && (
          <div className="rounded-lg border border-gray-500 p-4 space-y-4">
            <p className="text-sm font-semibold">Child Vitals</p>
            <form.AppField name="scoliosis">
              {(field) => (
                <field.SelectField
                  label="Scoliosis"
                  dropdownOptions={SCOLIOSIS_OPTIONS}
                />
              )}
            </form.AppField>
            <form.AppField name="pallor">
              {() => <YesNoRadioField label="Pallor" />}
            </form.AppField>
            <div className="space-y-4">
              <p className="text-sm font-semibold">Puberty</p>
              {pubertyItems.length === 0 && (
                <p className="text-sm text-gray-500">
                  Select a gender to screen for puberty.
                </p>
              )}
              {pubertyItems.map(({ flag, age, label, ageLabel }) => (
                <div key={flag} className="space-y-4">
                  <form.AppField name={flag}>
                    {() => <YesNoRadioField label={label} />}
                  </form.AppField>
                  {form.state.values[flag] === true && (
                    <form.AppField name={age}>
                      {(field) => (
                        <field.TextField
                          label={ageLabel}
                          type="number"
                          min={1}
                        />
                      )}
                    </form.AppField>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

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
