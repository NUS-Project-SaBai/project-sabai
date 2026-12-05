import { useMemo } from "react";
import { useSelector } from "@tanstack/react-form";
import toast from "react-hot-toast";
import clsx from "clsx";
import { HiExclamationTriangle } from "react-icons/hi2";
import type { Vital } from "@/db/schema/vitals";
import { trpc } from "@/utils/trpc";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useAppForm } from "@/components/form/app-form";
import { TypedRadioField } from "@/components/form/typed-radio-field";
import { Button } from "@/components/interactive/Button/Button";
import FormSection from "@/components/interactive/inputs/FormSection";
import { HeightWeightChart } from "@/components/vitals/HeightWeightChart";
import {
  classifyBloodPressure,
  describeBloodPressureThreshold,
  hasLowHeightAndWeight,
} from "@/lib/utils/vitals";
import { calculateAge } from "@/lib/utils/patient";
import {
  blankVitalsFormValues,
  toVitalsPayload,
} from "@/lib/mappers/vitals.mapper";
import {
  vitalsFormSchema,
  type VitalsFormInput,
} from "@/server/schemas/vitals";
import type { Gender } from "@/types/patient";

type VitalsFormProps = {
  visitId: number;
  visitDate: Date | string;
  patient: { dateOfBirth: Date; gender: Gender };
};

// Number inputs bound as strings so a cleared field stays "" (the schema maps it
// to `null`) instead of `NaN`; exponent notation is rejected.
const numericInputProps = {
  type: "number",
  onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "e" || event.key === "E") event.preventDefault();
  },
  onPaste: (event: React.ClipboardEvent<HTMLInputElement>) => {
    if (/[eE]/.test(event.clipboardData.getData("text")))
      event.preventDefault();
  },
} satisfies React.ComponentProps<"input">;

const toNumberOrNull = (value: string | number | null | undefined) =>
  value === "" || value == null ? null : Number(value);

/** Render with `key={visitId}` so the form resets when the visit changes. */
export function VitalsForm(props: VitalsFormProps) {
  const { data: vitalData, isLoading } =
    trpc.vitalsRouter.getByVisitId.useQuery(
      { visitId: props.visitId },
      { enabled: !!props.visitId },
    );

  if (isLoading) {
    return <LoadingSpinner message="Loading Vitals" className="p-12" />;
  }

  return <VitalsFormBody {...props} vitalData={vitalData ?? null} />;
}

function VitalsFormBody({
  visitId,
  visitDate,
  patient,
  vitalData,
}: VitalsFormProps & { vitalData: Vital | null }) {
  const defaultValues: VitalsFormInput = useMemo(
    () => ({ ...blankVitalsFormValues(), ...vitalData }),
    [vitalData],
  );

  const utils = trpc.useUtils();

  const mutationOptions = {
    onSuccess: (saved: Vital) => {
      // Seed the cache so a second save updates instead of creating a duplicate
      // while the refetch is pending.
      utils.vitalsRouter.getByVisitId.setData({ visitId }, saved);
      utils.vitalsRouter.getByVisitId.invalidate({ visitId });
      toast.success("Vitals saved successfully!");
    },
    onError: () => {
      toast.error("Failed to save vitals.");
    },
  };

  const createVitalsMutation =
    trpc.vitalsRouter.create.useMutation(mutationOptions);
  const updateVitalsMutation =
    trpc.vitalsRouter.updateByVisitId.useMutation(mutationOptions);

  const form = useAppForm({
    defaultValues,
    validators: { onChange: vitalsFormSchema },
    onSubmit: ({ value, formApi }) => {
      if (!formApi.state.isDirty) {
        toast("No form field changed!");
        return;
      }

      // Validators don't transform values; parse to get the schema output.
      const data = vitalsFormSchema.parse(value);
      const payload = { visitId, ...toVitalsPayload(data) };

      if (!vitalData) {
        createVitalsMutation.mutate(payload);
      } else {
        updateVitalsMutation.mutate(payload);
      }
    },
  });

  const heightValue = useSelector(form.store, (state) => state.values.height);
  const weightValue = useSelector(form.store, (state) => state.values.weight);

  const patientAge = calculateAge(patient.dateOfBirth, new Date(visitDate));

  const chartHeight = heightValue ? parseFloat(String(heightValue)) : null;
  const chartWeight = weightValue ? parseFloat(String(weightValue)) : null;
  const showChart = patientAge >= 2 && patientAge <= 18;

  const systolicValue = toNumberOrNull(
    useSelector(form.store, (state) => state.values.systolic),
  );
  const diastolicValue = toNumberOrNull(
    useSelector(form.store, (state) => state.values.diastolic),
  );

  const bloodPressureStatus =
    systolicValue !== null && diastolicValue !== null
      ? classifyBloodPressure(systolicValue, diastolicValue)
      : null;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        form.handleSubmit();
      }}
      className={clsx(
        "grid grid-cols-1 gap-6",
        showChart && "min-[1128px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]",
      )}
    >
      <FormSection
        title="Body Measurements"
        description="General physical measurements."
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <form.AppField name="height">
            {(field) => (
              <field.TextField
                label="Height (cm)"
                step="0.1"
                {...numericInputProps}
              />
            )}
          </form.AppField>
          <form.AppField name="weight">
            {(field) => (
              <field.TextField
                label="Weight (kg)"
                step="0.01"
                {...numericInputProps}
              />
            )}
          </form.AppField>
          <form.AppField name="temperature">
            {(field) => (
              <field.TextField
                label="Body Temperature (°C)"
                step="0.1"
                {...numericInputProps}
              />
            )}
          </form.AppField>
        </div>
      </FormSection>

      {/* Wide screens: sticky side column spanning every form row. */}
      {showChart && (
        <div
          className="min-[1128px]:col-start-2 min-[1128px]:row-start-1 min-[1128px]:row-span-6 self-start min-[1128px]:sticky min-[1128px]:top-20"
          data-growth-chart
        >
          <FormSection
            title="Growth Charts"
            description="Height (blue) and weight (red) plotted on the NCHS growth chart for this patient's age and gender."
          >
            <HeightWeightChart
              age={patientAge}
              height={chartHeight}
              weight={chartWeight}
              gender={patient.gender}
            />
          </FormSection>
          {hasLowHeightAndWeight(chartHeight, chartWeight) && (
            <div
              role="alert"
              className="mt-4 flex items-center gap-2 text-sm text-warning"
            >
              <HiExclamationTriangle aria-hidden="true" className="h-4 w-4" />
              Height and weight are both below the growth chart range. Please
              review these measurements.
            </div>
          )}
        </div>
      )}

      <FormSection
        title="Cardiovascular"
        description="Blood pressure and heart rate readings."
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <form.AppField name="systolic">
            {(field) => (
              <field.TextField
                label="Systolic Blood Pressure (mmHg)"
                {...numericInputProps}
              />
            )}
          </form.AppField>
          <form.AppField name="diastolic">
            {(field) => (
              <field.TextField
                label="Diastolic Blood Pressure (mmHg)"
                {...numericInputProps}
              />
            )}
          </form.AppField>
          <form.AppField name="heartRate">
            {(field) => (
              <field.TextField
                label="Heart Rate (BPM)"
                {...numericInputProps}
              />
            )}
          </form.AppField>
        </div>

        {bloodPressureStatus && (
          <div className="mt-4 flex items-center gap-2">
            <span
              className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset
                  ${
                    bloodPressureStatus === "Pre-HTN"
                      ? "bg-warning-subtle text-warning"
                      : "bg-danger-subtle text-danger"
                  }`}
            >
              <HiExclamationTriangle
                aria-hidden="true"
                className="mr-1 h-4 w-4"
              />
              {bloodPressureStatus}
            </span>

            <span className="text-xs text-text-muted">
              {describeBloodPressureThreshold(bloodPressureStatus)}
            </span>
          </div>
        )}
      </FormSection>

      <FormSection
        title="Blood & Metabolic"
        description="Blood glucose, haemoglobin and diabetes status."
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <form.AppField name="bloodGlucoseFasting">
            {(field) => (
              <field.TextField
                label="Fasting Blood Glucose (mmol/L)"
                step="0.01"
                {...numericInputProps}
              />
            )}
          </form.AppField>
          <form.AppField name="bloodGlucoseNonFasting">
            {(field) => (
              <field.TextField
                label="Non-Fasting Blood Glucose (mmol/L)"
                step="0.01"
                {...numericInputProps}
              />
            )}
          </form.AppField>
          <form.AppField name="hba1c">
            {(field) => (
              <field.TextField
                label="HbA1c Level (%)"
                step="0.01"
                {...numericInputProps}
              />
            )}
          </form.AppField>
          <form.AppField name="hemocueCount">
            {(field) => (
              <field.TextField
                label="Hemocue Hemoglobin Count (g/dL)"
                step="0.01"
                {...numericInputProps}
              />
            )}
          </form.AppField>
        </div>
        <div className="mt-6">
          <form.AppField name="diabetesMellitus">
            {(field) => (
              <TypedRadioField
                field={field}
                label="Diabetes Mellitus History Status Flag"
                options={[
                  { label: "Positive", value: true },
                  { label: "Negative", value: false },
                ]}
              />
            )}
          </form.AppField>
        </div>
      </FormSection>

      <FormSection title="Urinalysis" description="Urine test findings.">
        <form.AppField name="urineTest">
          {(field) => (
            <field.TextareaField
              label="Urinalysis Diagnostics (Leukocytes, Nitrites, Protein notes)"
              rows={3}
            />
          )}
        </form.AppField>
      </FormSection>

      <FormSection
        title="Additional Remarks"
        description="Any additional clinical notes."
      >
        <form.AppField name="others">
          {(field) => (
            <field.TextareaField label="Additional Clinical Remarks" rows={3} />
          )}
        </form.AppField>
      </FormSection>

      <div className="flex justify-end pt-2">
        <div className="w-full md:w-44">
          <Button
            type="submit"
            title="Save Records"
            colour="emerald"
            loading={
              createVitalsMutation.isPending || updateVitalsMutation.isPending
            }
          />
        </div>
      </div>
    </form>
  );
}
