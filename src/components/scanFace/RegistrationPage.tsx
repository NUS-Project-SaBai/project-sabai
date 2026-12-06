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
import type { AnyFormApi } from "@tanstack/react-form";
import type { ScanFaceEvent, ScanFaceState } from "@/lib/machines/scanFaceFlow";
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

const PUBERTY_FLAGS = new Set<string>(
  ALL_PUBERTY_ITEMS.map((item) => item.flag),
);

/**
 * Clears puberty answers that no longer apply, in the same change that made
 * them stale (a new gender, or a milestone answered "No"), so the form never
 * renders or submits an answer for a hidden question.
 */
function clearInapplicablePuberty(form: AnyFormApi) {
  const gender = form.getFieldValue("gender") as
    | keyof typeof PUBERTY_ITEMS_BY_GENDER
    | ""
    | undefined;
  const activeItems = gender ? PUBERTY_ITEMS_BY_GENDER[gender] : [];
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
}

/**
 * The registration form of the Scan Face flow. `state` is the flow's
 * `registering` state (`src/lib/machines/scanFaceFlow.ts`): while it is busy
 * the form cannot be submitted again and "Match Instead" is disabled.
 */
export default function RegistrationPage({
  state,
  send,
}: {
  state: Extract<ScanFaceState, { kind: "registering" }>;
  send: (event: ScanFaceEvent) => void;
}) {
  const { photo, busy, lastCreated } = state;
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
    listeners: {
      onChange: ({ fieldApi, formApi }) => {
        if (fieldApi.name === "gender" || PUBERTY_FLAGS.has(fieldApi.name)) {
          clearInapplicablePuberty(formApi);
        }
      },
    },
    onSubmit: ({ value }) => handleSubmit(value),
  });

  const utils = trpc.useUtils();
  // Outcome handlers on the hook, not the call, so they run even if the form
  // is gone by the time the server answers.
  const createMutation = trpc.patientsRouter.create.useMutation({
    onSuccess(created) {
      void utils.patientsRouter.invalidate();
      toast.success("Patient created successfully!");
      form.reset();
      send({
        type: "registered",
        patient: created ? { id: created.id, name: created.name } : null,
      });
    },
    onError(error) {
      console.error("Error creating patient:", error);
      toast.error("Failed to create patient. Please try again.");
      send({ type: "requestEnded" });
    },
  });

  const { selectedVillageCodeId } = useVillageCode();

  const dobValue = useSelector(form.store, (s) => s.values.dateOfBirth);
  const genderValue = useSelector(form.store, (s) => s.values.gender);
  // Milestones answered "Yes", which show their age field.
  const answeredYes = useSelector(form.store, (s) =>
    ALL_PUBERTY_ITEMS.filter((item) => s.values[item.flag] === true)
      .map((item) => item.flag)
      .join(" "),
  ).split(" ");

  // "T00:00:00" parses as local time; a bare "YYYY-MM-DD" is UTC midnight,
  // which is off by a day west of UTC.
  const patientAge = dobValue
    ? calculateAge(new Date(dobValue + "T00:00:00"))
    : undefined;

  const isPediatric =
    patientAge !== undefined && patientAge < PEDIATRIC_AGE_THRESHOLD;

  const pubertyItems = genderValue ? PUBERTY_ITEMS_BY_GENDER[genderValue] : [];

  const isSubmitting = busy || createMutation.isPending === true;

  const handleSubmit = (data: PatientRegistrationValues) => {
    if (isSubmitting) return;

    if (!photo) {
      toast.error("Please capture a face image before submitting.");
      return;
    }

    if (!selectedVillageCodeId) {
      toast.error("Please select a village code before submitting.");
      return;
    }

    send({ type: "requestStarted" });
    createMutation.mutate(
      toPatientCreateInput(data, {
        patientImage: photo,
        villageCodeId: selectedVillageCodeId,
        pediatric: isPediatric,
      }),
    );
  };

  return (
    <AppPanel
      title="Register new patient"
      actions={
        <Button
          variant="outline"
          disabled={isSubmitting}
          onClick={() => send({ type: "matchInstead" })}
        >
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
                  {answeredYes.includes(flag) && (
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
            disabled={isSubmitting}
            className="max-sm:w-full"
          >
            <UserPlus aria-hidden />
            {isSubmitting ? "Creating new patient..." : "Create New Patient"}
          </Button>
        </div>
      </form>
    </AppPanel>
  );
}
