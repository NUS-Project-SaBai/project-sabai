import { useEffect, useState } from "react";
import Link from "next/link";
import { useSelector } from "@tanstack/react-form";
import toast from "react-hot-toast";
import { CircleCheck, ScanSearch, UserPlus } from "lucide-react";
import { trpc } from "@/utils/trpc";
import { useAppForm } from "@/components/form/app-form";
import {
  TypedRadioField,
  yesNoRadioOptions,
} from "@/components/form/typed-radio-field";
import { AppPanel } from "@/components/app/AppPanel";
import { Button } from "@/components/ui/button";
import { Mode } from "@/types/scan";
import { useVillageCode } from "@/lib/context/VillageCodeContext";
import { calculateAge, formatPatientId } from "@/lib/utils/patient";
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
import { paths } from "@/utils/paths";

const SCOLIOSIS_OPTIONS: DropdownOption[] = [
  { label: "Normal", value: "normal" },
  { label: "Abnormal", value: "abnormal" },
];

/** A titled block inside the registration panel. */
function FormSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border border-border">
      <h3 className="border-b border-border bg-muted px-3 py-1 text-xs font-bold touch:text-sm">
        {title}
      </h3>
      <div className="p-3">{children}</div>
    </section>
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
  const [lastCreated, setLastCreated] = useState<{
    id: number;
    name: string;
  } | null>(null);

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
        onSuccess(created) {
          toast.success("Patient created successfully!");
          setLastCreated(
            created ? { id: created.id, name: created.name } : null,
          );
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
    <AppPanel
      title="Register new patient"
      actions={
        <Button variant="outline" onClick={() => setMode(Mode.MATCHING)}>
          <ScanSearch aria-hidden />
          Match Instead
        </Button>
      }
    >
      {lastCreated ? (
        <p className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 border border-success/40 bg-success-subtle px-3 py-2 text-xs text-success touch:text-sm">
          <CircleCheck aria-hidden className="size-4 shrink-0" />
          <span>
            Registered <span className="font-semibold">{lastCreated.name}</span>{" "}
            (
            <span className="font-mono">{formatPatientId(lastCreated.id)}</span>
            ) and started a visit.
          </span>
          <Link
            href={paths.patientDetail(lastCreated.id)}
            className="font-semibold text-primary underline-offset-2 hover:underline"
          >
            Open record
          </Link>
        </p>
      ) : null}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          form.handleSubmit();
        }}
        className="flex flex-col gap-3"
      >
        <PatientDemographicsFields form={form} />
        {isPediatric && (
          <FormSection
            title={`Child vitals (under ${PEDIATRIC_AGE_THRESHOLD})`}
          >
            <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
              <form.AppField name="scoliosis">
                {(field) => (
                  <field.SelectField
                    label="Scoliosis"
                    dropdownOptions={SCOLIOSIS_OPTIONS}
                  />
                )}
              </form.AppField>
              <form.AppField name="pallor">
                {(field) => (
                  <TypedRadioField
                    field={field}
                    label="Pallor"
                    options={yesNoRadioOptions}
                  />
                )}
              </form.AppField>
            </div>
            <h4 className="mt-3 mb-2 border-t border-border pt-3 text-xs font-bold touch:text-sm">
              Puberty
            </h4>
            {pubertyItems.length === 0 && (
              <p className="text-xs text-muted-foreground touch:text-sm">
                Select a gender to screen for puberty.
              </p>
            )}
            <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
              {pubertyItems.map(({ flag, age, label, ageLabel }) => (
                <div key={flag} className="flex flex-col gap-2">
                  <form.AppField name={flag}>
                    {(field) => (
                      <TypedRadioField
                        field={field}
                        label={label}
                        options={yesNoRadioOptions}
                      />
                    )}
                  </form.AppField>
                  {form.state.values[flag] === true && (
                    <form.AppField name={age}>
                      {(field) => (
                        <field.TextField
                          label={ageLabel}
                          type="number"
                          inputMode="numeric"
                          min={1}
                          className="max-w-40"
                        />
                      )}
                    </form.AppField>
                  )}
                </div>
              ))}
            </div>
          </FormSection>
        )}

        <div className="flex justify-end border-t border-border pt-3">
          <Button
            type="submit"
            disabled={createMutation.isPending}
            className="max-sm:w-full"
          >
            <UserPlus aria-hidden />
            {createMutation.isPending
              ? "Creating new patient..."
              : "Create New Patient"}
          </Button>
        </div>
      </form>
    </AppPanel>
  );
}
