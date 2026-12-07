import { useEffect } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import clsx from "clsx";
import { HiExclamationTriangle } from "react-icons/hi2";
import type { Vital } from "@/db/schema/vitals";
import { trpc } from "@/utils/trpc";
import LoadingSpinner from "@/components/LoadingSpinner";
import { RHFInput } from "@/components/interactive/RHF/RHFInput";
import { RHFRadio } from "@/components/interactive/RHF/RHFRadio";
import { RHFTextArea } from "@/components/interactive/RHF/RHFTextArea";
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
  type VitalsFormOutput,
} from "@/server/schemas/vitals";
import type { Gender } from "@/types/patient";

type VitalsFormProps = {
  visitId: number;
  visitDate: Date | string;
  patient: { dateOfBirth: Date; gender: Gender };
};

/**
 * The vitals form for a single visit. Loads the visit's saved record, resets to
 * a blank form when there is none, and saves via create or update-by-visit.
 * Render it with `key={visitId}` (or let the enclosing page do so) when the
 * visit can change.
 */
export function VitalsForm({ visitId, visitDate, patient }: VitalsFormProps) {
  const methods = useForm<VitalsFormInput, unknown, VitalsFormOutput>({
    resolver: zodResolver(vitalsFormSchema),
  });
  const {
    reset,
    handleSubmit,
    control,
    formState: { isDirty },
  } = methods;

  const heightValue = useWatch({ control, name: "height" });
  const weightValue = useWatch({ control, name: "weight" });

  const patientAge = calculateAge(patient.dateOfBirth, new Date(visitDate));

  const chartHeight = heightValue ? parseFloat(String(heightValue)) : null;
  const chartWeight = weightValue ? parseFloat(String(weightValue)) : null;
  const showChart = patientAge >= 2 && patientAge <= 18;
  const lowHeightAndWeight = hasLowHeightAndWeight(chartHeight, chartWeight);

  // Track input values typed by user
  const watchedSystolic = useWatch({ control, name: "systolic" });
  const watchedDiastolic = useWatch({ control, name: "diastolic" });

  const systolicValue =
    watchedSystolic === "" || watchedSystolic == null
      ? null
      : Number(watchedSystolic);
  const diastolicValue =
    watchedDiastolic === "" || watchedDiastolic == null
      ? null
      : Number(watchedDiastolic);

  const bloodPressureStatus =
    systolicValue !== null && diastolicValue !== null
      ? classifyBloodPressure(systolicValue, diastolicValue)
      : null;

  const { data: vitalData, isLoading: vitalsLoading } =
    trpc.vitalsRouter.getByVisitId.useQuery(
      { visitId },
      { enabled: !!visitId },
    );

  const utils = trpc.useUtils();

  const mutationOptions = {
    onSuccess: (saved: Vital) => {
      // Write the saved row straight into the cache so a second save updates
      // this record instead of creating a duplicate while a refetch is pending.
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

  useEffect(() => {
    if (vitalData) {
      reset({ ...vitalData });
    } else if (!vitalsLoading) {
      reset(blankVitalsFormValues());
    }
  }, [vitalData, vitalsLoading, reset]);

  if (vitalsLoading)
    return <LoadingSpinner message="Loading Vitals" className="p-12" />;

  const onSubmit = (data: VitalsFormOutput) => {
    if (!isDirty) {
      toast("No form field changed!");
      return;
    }

    const payload = { visitId, ...toVitalsPayload(data) };

    if (!vitalData) {
      createVitalsMutation.mutate(payload);
    } else {
      updateVitalsMutation.mutate(payload);
    }
  };

  return (
    <FormProvider {...methods}>
      <form
        onSubmit={handleSubmit(onSubmit)}
        className={clsx(
          "grid grid-cols-1 gap-6",
          showChart &&
            "min-[1128px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]",
        )}
      >
        {/* Body measurements */}
        <FormSection
          title="Body Measurements"
          description="General physical measurements."
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <RHFInput
              name="height"
              label="Height (cm)"
              type="number"
              step="0.1"
            />
            <RHFInput
              name="weight"
              label="Weight (kg)"
              type="number"
              step="0.01"
            />
            <RHFInput
              name="temperature"
              label="Body Temperature (°C)"
              type="number"
              step="0.1"
            />
          </div>
          {showChart && lowHeightAndWeight && (
            <div
              role="alert"
              className="mt-4 flex items-center gap-2 text-sm text-warning"
            >
              <HiExclamationTriangle aria-hidden="true" className="h-4 w-4" />
              Height and weight are both below the growth chart range. Please
              review these measurements.
            </div>
          )}
        </FormSection>

        {/* Growth chart: below Body Measurements on narrow screens, pinned in a
            side column spanning every form row on wide screens, offset below the
            sticky patient search bar. */}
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
          </div>
        )}

        {/* Cardiovascular */}
        <FormSection
          title="Cardiovascular"
          description="Blood pressure and heart rate readings."
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <RHFInput
              name="systolic"
              label="Systolic Blood Pressure (mmHg)"
              type="number"
            />
            <RHFInput
              name="diastolic"
              label="Diastolic Blood Pressure (mmHg)"
              type="number"
            />
            <RHFInput name="heartRate" label="Heart Rate (BPM)" type="number" />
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

        {/* Blood & metabolic */}
        <FormSection
          title="Blood & Metabolic"
          description="Blood glucose, haemoglobin and diabetes status."
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <RHFInput
              name="bloodGlucoseFasting"
              label="Fasting Blood Glucose (mmol/L)"
              type="number"
              step="0.01"
            />
            <RHFInput
              name="bloodGlucoseNonFasting"
              label="Non-Fasting Blood Glucose (mmol/L)"
              type="number"
              step="0.01"
            />
            <RHFInput
              name="hba1c"
              label="HbA1c Level (%)"
              type="number"
              step="0.01"
            />
            <RHFInput
              name="hemocueCount"
              label="Hemocue Hemoglobin Count (g/dL)"
              type="number"
              step="0.01"
            />
          </div>
          <div className="mt-6">
            <RHFRadio
              name="diabetesMellitus"
              label="Diabetes Mellitus History Status Flag"
              radioOptions={[
                { label: "Positive", value: true },
                { label: "Negative", value: false },
              ]}
            />
          </div>
        </FormSection>

        {/* Urinalysis */}
        <FormSection title="Urinalysis" description="Urine test findings.">
          <RHFTextArea
            name="urineTest"
            label="Urinalysis Diagnostics (Leukocytes, Nitrites, Protein notes)"
            rows={3}
          />
        </FormSection>

        {/* Additional remarks */}
        <FormSection
          title="Additional Remarks"
          description="Any additional clinical notes."
        >
          <RHFTextArea
            name="others"
            label="Additional Clinical Remarks"
            rows={3}
          />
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
    </FormProvider>
  );
}
