import { HiExclamationTriangle } from "react-icons/hi2";
import { useId, useMemo } from "react";
import { useSelector } from "@tanstack/react-form";
import { toast } from "sonner";
import { TriangleAlert } from "lucide-react";
import { cn } from "cn";
import type { Vital } from "@/db/schema/vitals";
import { trpc } from "@/utils/trpc";
import QueryStateView from "@/components/interactive/QueryStateView";
import { AppPanel } from "@/components/app/AppPanel";
import {
  KeyboardForm,
  SaveBar,
  SaveButton,
  useAppForm,
} from "@/components/form/app-form";
import {
  useFormChanged,
  useStationRecord,
} from "@/components/form/use-station-record";
import { fieldLabelClassName } from "@/components/form/fields";
import {
  TypedRadioField,
  yesNoRadioOptions,
} from "@/components/form/typed-radio-field";
import { HeightWeightChart } from "@/components/vitals/HeightWeightChart";
import {
  classifyBloodPressure,
  computeBmi,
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

const toNumberOrNull = (value: string | number | null | undefined) =>
  value === "" || value == null ? null : Number(value);

const toText = (value: string | number | null | undefined) =>
  value === "" || value == null ? null : String(value);

/** The first line of a note, for a collapsed panel's summary. */
const noteSummary = (note: string | null | undefined) =>
  note?.trim() ? note.trim().split("\n")[0] : "–";

const toFormValues = (vital: Vital | null): VitalsFormInput => ({
  ...blankVitalsFormValues(),
  ...vital,
});

/** Render with `key={visitId}` so the form resets when the visit changes. */
export function VitalsForm(props: VitalsFormProps) {
  const query = trpc.vitalsRouter.getByVisitId.useQuery(
    { visitId: props.visitId },
    { enabled: !!props.visitId },
  );

  return (
    <QueryStateView
      query={query}
      // `null` is "no vitals yet": a blank form that creates them.
      isEmpty={() => false}
      emptyMessage=""
      loadingMessage="Loading Vitals"
      errorMessage="Vitals for this visit could not be loaded. Check the connection and try again."
      onRetry={() => void query.refetch()}
    >
      {(vitals) => <VitalsFormBody {...props} loaded={vitals} />}
    </QueryStateView>
  );
}

function VitalsFormBody({
  visitId,
  visitDate,
  patient,
  loaded,
}: VitalsFormProps & { loaded: Vital | null }) {
  const utils = trpc.useUtils();
  const station = useStationRecord<Vital, VitalsFormInput>({
    loaded,
    toFormValues,
    onSaved: (saved) => {
      // Seed the cache so a second save updates instead of creating a duplicate
      // while the refetch is pending.
      utils.vitalsRouter.getByVisitId.setData({ visitId }, saved);
      void utils.vitalsRouter.getByVisitId.invalidate({ visitId });
      toast.success("Vitals saved successfully!");
    },
    errorMessage: "Failed to save vitals.",
    reload: () => void utils.vitalsRouter.getByVisitId.invalidate({ visitId }),
  });
  const defaultValues = useMemo(
    () => toFormValues(station.record),
    [station.record],
  );

  const createVitalsMutation = trpc.vitalsRouter.create.useMutation(
    station.mutationOptions,
  );
  const updateVitalsMutation = trpc.vitalsRouter.updateByVisitId.useMutation(
    station.mutationOptions,
  );

  const form = useAppForm({
    defaultValues,
    validators: { onChange: vitalsFormSchema },
    onSubmit: ({ value, formApi }) =>
      station.submit({
        form: formApi,
        values: value,
        baseline: defaultValues,
        save: (record) => {
          // Validators don't transform values; parse to get the schema output.
          const data = vitalsFormSchema.parse(value);
          const payload = { visitId, ...toVitalsPayload(data) };
          if (record) updateVitalsMutation.mutate(payload);
          else createVitalsMutation.mutate(payload);
        },
      }),
  });

  const bmiLabelId = useId();
  const isDirty = useFormChanged(form, defaultValues);
  const heightValue = useSelector(form.store, (state) => state.values.height);
  const weightValue = useSelector(form.store, (state) => state.values.weight);
  const systolicValue = toNumberOrNull(
    useSelector(form.store, (state) => state.values.systolic),
  );
  const diastolicValue = toNumberOrNull(
    useSelector(form.store, (state) => state.values.diastolic),
  );
  const urineTest = useSelector(form.store, (state) => state.values.urineTest);
  const others = useSelector(form.store, (state) => state.values.others);

  const patientAge = calculateAge(patient.dateOfBirth, new Date(visitDate));
  const showChart = patientAge >= 2 && patientAge <= 18;
  const chartHeight = heightValue ? parseFloat(String(heightValue)) : null;
  const chartWeight = weightValue ? parseFloat(String(weightValue)) : null;

  const bmi = computeBmi(toText(heightValue), toText(weightValue));
  const bmiIsValid = !Number.isNaN(Number(bmi));

  const bloodPressureStatus =
    systolicValue !== null && diastolicValue !== null
      ? classifyBloodPressure(systolicValue, diastolicValue)
      : null;

  // On wide screens the growth chart is a sticky side column; every other
  // block stays in the first column.
  const mainColumn = showChart ? "min-[1128px]:col-start-1" : undefined;

  return (
    <KeyboardForm
      onSubmit={form.handleSubmit}
      busy={station.saving}
      aria-label="Vitals"
      className={cn(
        "grid grid-cols-1 gap-3",
        showChart && "min-[1128px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]",
      )}
    >
      <AppPanel title="Body Measurements" className={mainColumn}>
        <div className="grid grid-cols-2 items-start gap-3 lg:grid-cols-4">
          <form.AppField name="height">
            {(field) => (
              <field.DecimalField label="Height" unit="cm" step="0.1" />
            )}
          </form.AppField>
          <form.AppField name="weight">
            {(field) => (
              <field.DecimalField label="Weight" unit="kg" step="0.01" />
            )}
          </form.AppField>
          <form.AppField name="temperature">
            {(field) => (
              <field.DecimalField label="Temperature" unit="°C" step="0.1" />
            )}
          </form.AppField>
          {/* Not an <output>: its implicit "status" role would read like a toast. */}
          <div className="flex min-w-0 flex-col gap-1">
            <span id={bmiLabelId} className={fieldLabelClassName}>
              BMI
            </span>
            <div
              aria-labelledby={bmiLabelId}
              aria-live="polite"
              className="flex h-8 items-center border border-dashed border-border bg-muted px-2.5 text-sm tabular-nums touch:h-11 touch:text-base"
            >
              {bmiIsValid ? bmi : "–"}
            </div>
          </div>
        </div>
      </AppPanel>

      {/* Phones: right under Body Measurements, next to the height and weight
          it plots. Wide screens: a sticky side column spanning every row. */}
      {showChart && (
        <div
          className="self-start min-[1128px]:sticky min-[1128px]:top-[calc(var(--app-header-h)+0.75rem)] min-[1128px]:col-start-2 min-[1128px]:row-span-6 min-[1128px]:row-start-1"
          data-growth-chart
        >
          {/* Always open: the chart is the point of weighing a child. */}
          <AppPanel
            title="Growth Charts"
            description="Height (blue) and weight (red) on the NCHS chart for this patient's age and gender"
          >
            <HeightWeightChart
              age={patientAge}
              height={chartHeight}
              weight={chartWeight}
              gender={patient.gender}
            />
            {hasLowHeightAndWeight(chartHeight, chartWeight) ? (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2 text-sm text-warning"
              >
                <HiExclamationTriangle aria-hidden="true" className="h-4 w-4" />
                Height and weight are both below the growth chart range. Please
                review these measurements.
              </div>
            ) : null}
          </AppPanel>
        </div>
      )}

      <AppPanel title="Cardiovascular" className={mainColumn}>
        <div className="grid grid-cols-2 items-start gap-3 sm:grid-cols-3">
          <form.AppField name="systolic">
            {(field) => (
              <field.DecimalField label="Systolic BP" unit="mmHg" step="1" />
            )}
          </form.AppField>
          <form.AppField name="diastolic">
            {(field) => (
              <field.DecimalField label="Diastolic BP" unit="mmHg" step="1" />
            )}
          </form.AppField>
          <form.AppField name="heartRate">
            {(field) => (
              <field.DecimalField label="Heart rate" unit="bpm" step="1" />
            )}
          </form.AppField>
        </div>

        {bloodPressureStatus && (
          <div
            aria-live="polite"
            className="mt-3 flex flex-wrap items-center gap-2"
          >
            <span
              className={cn(
                "inline-flex items-center gap-1 border px-2 py-0.5 text-xs font-bold touch:text-sm",
                bloodPressureStatus === "Pre-HTN"
                  ? "border-warning-border bg-warning-subtle text-warning"
                  : "border-destructive/40 bg-destructive/10 text-destructive",
              )}
            >
              <TriangleAlert aria-hidden className="size-4" />
              {bloodPressureStatus}
            </span>
            <span className="text-xs text-muted-foreground touch:text-sm">
              {describeBloodPressureThreshold(bloodPressureStatus)}
            </span>
          </div>
        )}
      </AppPanel>

      <AppPanel title="Blood & Metabolic" className={mainColumn}>
        <div className="grid grid-cols-2 items-start gap-3 lg:grid-cols-4">
          <form.AppField name="bloodGlucoseFasting">
            {(field) => (
              <field.DecimalField
                label="Fasting glucose"
                unit="mmol/L"
                step="0.01"
              />
            )}
          </form.AppField>
          <form.AppField name="bloodGlucoseNonFasting">
            {(field) => (
              <field.DecimalField
                label="Non-fasting glucose"
                unit="mmol/L"
                step="0.01"
              />
            )}
          </form.AppField>
          <form.AppField name="hba1c">
            {(field) => (
              <field.DecimalField label="HbA1c" unit="%" step="0.01" />
            )}
          </form.AppField>
          <form.AppField name="hemocueCount">
            {(field) => (
              <field.DecimalField label="Hemocue Hb" unit="g/dL" step="0.01" />
            )}
          </form.AppField>
        </div>
        <form.AppField name="diabetesMellitus">
          {(field) => (
            <TypedRadioField
              field={field}
              label="History of diabetes mellitus"
              options={yesNoRadioOptions}
              clearable
              className="mt-3"
            />
          )}
        </form.AppField>
      </AppPanel>

      <AppPanel
        title="Urinalysis"
        description={
          <span className="line-clamp-1">{noteSummary(urineTest)}</span>
        }
        collapsible
        defaultOpen={!!defaultValues.urineTest}
        className={mainColumn}
      >
        <form.AppField name="urineTest">
          {(field) => (
            <field.TextareaField
              label="Urinalysis (leukocytes, nitrites, protein)"
              rows={3}
            />
          )}
        </form.AppField>
      </AppPanel>

      <AppPanel
        title="Additional Remarks"
        description={
          <span className="line-clamp-1">{noteSummary(others)}</span>
        }
        collapsible
        defaultOpen={!!defaultValues.others}
        className={mainColumn}
      >
        <form.AppField name="others">
          {(field) => (
            <field.TextareaField
              label="Additional clinical remarks"
              labelClassName="sr-only"
              rows={3}
            />
          )}
        </form.AppField>
      </AppPanel>

      <SaveBar
        dirty={isDirty}
        status={station.status}
        className={cn("mt-0", mainColumn)}
      >
        <SaveButton label="Save Records" saving={station.saving} />
      </SaveBar>
    </KeyboardForm>
  );
}
