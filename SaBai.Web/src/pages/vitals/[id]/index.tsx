import { useRouter } from "next/router";
import {
  FormProvider,
  useForm,
  useWatch,
  useFormContext,
} from "react-hook-form";
import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import Breadcrumbs from "@/components/Breadcrumbs";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  saBaiAPIEndpointsPatientsGetEndpointQueryOptions,
  saBaiAPIEndpointsPatientsVisitsGetEndpointQueryOptions,
  saBaiAPIEndpointsVitalsGetByVisitGetEndpointQueryOptions,
  saBaiAPIEndpointsVitalsGetByVisitGetEndpointQueryKey,
  saBaiAPIEndpointsVitalsCreatePostEndpointMutationOptions,
  saBaiAPIEndpointsVitalsUpdateByVisitPatchEndpointMutationOptions,
} from "@sabai/sdk/hooks";
import type { SaBaiAPIDomainGenderKey } from "@sabai/sdk/types";
import { apiConfig } from "@/lib/api/config";
import { getApiErrorMessage } from "@/lib/api/errors";
import PatientTopMenuLayout from "@/components/layouts/PatientTopMenuLayout";
import LoadingSpinner from "@/components/LoadingSpinner";
import { RHFDropdown } from "@/components/interactive/RHF/RHFDropdown";
import { useEffect, useMemo } from "react";
import { RHFInput } from "@/components/interactive/RHF/RHFInput";
import { RHFRadio } from "@/components/interactive/RHF/RHFRadio";
import { RHFTextArea } from "@/components/interactive/RHF/RHFTextArea";
import { Button } from "@/components/interactive/Button/Button";
import toast from "react-hot-toast";
import { formatVisitDate } from "@/lib/utils/visit";
import FormSection from "@/components/interactive/inputs/FormSection";
import { useState } from "react";
import Modal from "@/components/interactive/Modal";
import EditPatientForm from "@/components/patient/EditPatientForm";
import { HeightWeightChart } from "@/components/vitals/HeightWeightChart";
import clsx from "clsx";
import { HiExclamationTriangle } from "react-icons/hi2";
import {
  classifyBloodPressure,
  describeBloodPressureThreshold,
} from "@/lib/utils/vitals";

type VitalsFormValues = {
  height?: string | number | null;
  weight?: string | number | null;
  temperature?: string | number | null;
  systolic?: string | number | null;
  diastolic?: string | number | null;
  heartRate?: string | number | null;
  hemocueCount?: string | number | null;
  diabetesMellitus: boolean | null;
  urineTest?: string | null;
  bloodGlucoseNonFasting?: string | number | null;
  bloodGlucoseFasting?: string | number | null;
  hba1c?: string | number | null;
  others?: string | null;
  visitSelect: string;
};

export default function PatientVitalsPage() {
  const router = useRouter();
  const { id } = router.query;
  const methods = useForm();
  const { setValue } = methods;
  const [isEditingPatient, setIsEditingPatient] = useState(false);

  // Fetch patient
  const { data: patient, isLoading: patientLoading } = useQuery({
    ...saBaiAPIEndpointsPatientsGetEndpointQueryOptions(
      { path: { id: String(id) } },
      apiConfig,
    ),
    enabled: !!id,
  });

  // Fetch visits
  const { data: visitsData, isLoading: visitsLoading } = useQuery({
    ...saBaiAPIEndpointsPatientsVisitsGetEndpointQueryOptions(
      { path: { patientId: String(id) } },
      apiConfig,
    ),
    enabled: !!id,
  });
  const visits = visitsData?.visits;

  // Watch the form field to get selected visit (must be before early returns)
  const selectedVisitValue = useWatch({
    control: methods.control,
    name: "visitSelect",
  });

  // Automatically select visit if only got one
  useEffect(() => {
    if (visits && visits.length == 1) {
      setValue("visitSelect", visits[0].id.toString());
    }
  }, [visits, setValue]);

  // Ensure the router is fully initialized and patientId exists
  if (!router.isReady || patientLoading || visitsLoading) {
    return (
      <LoadingSpinner
        message="Loading patient and visits..."
        className="p-12"
      />
    );
  }

  // Only check if patient is missing AFTER we are certain the query ran
  if (!patient) {
    return (
      <div className="p-5 text-center font-semibold text-red-500">
        Patient not found
      </div>
    );
  }

  // Only get selected visit when explicitly chosen from dropdown
  const selectedVisit = selectedVisitValue
    ? visits?.find((v) => v.id.toString() === selectedVisitValue)
    : null;

  return (
    <div className="min-h-screen flex-1 p-8 bg-slate-50">
      <div className="w-full max-w-5xl has-[[data-growth-chart]]:max-w-7xl">
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            { label: "Vitals", href: "/vitals" },
            { label: `Vitals for — ${patient.name}` },
          ]}
        />

        <div className="flex items-start justify-between gap-4 mb-8">
          <h1 className="text-3xl font-bold text-slate-900">
            Patient Vitals — {patient.name}
          </h1>
          <Button
            title="Edit Patient Details"
            colour="indigo"
            onClick={() => setIsEditingPatient(true)}
            className="shrink-0 max-w-min text-center sm:max-w-none"
          />
        </div>

        {isEditingPatient && (
          <Modal
            title="Edit Patient Details"
            onClose={() => setIsEditingPatient(false)}
            maxWidthClassName="max-w-2xl"
          >
            <EditPatientForm
              patient={patient}
              onSuccess={() => setIsEditingPatient(false)}
            />
          </Modal>
        )}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-clip">
          <FormProvider {...methods}>
            <div className="p-6 border-b border-slate-100 bg-slate-50/50">
              {visits && visits.length > 0 ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-center">
                  <div className="w-full max-w-md">
                    <RHFDropdown
                      name="visitSelect"
                      label="Choose visit"
                      dropdownOptions={visits.map((visit) => ({
                        label: formatVisitDate(visit.date),
                        value: visit.id.toString(),
                      }))}
                    />
                  </div>
                  <div className="text-center text-sm text-slate-600">
                    Filling up vitals form for visit on{" "}
                    <span className="font-semibold text-slate-900">
                      {selectedVisit
                        ? formatVisitDate(selectedVisit.date)
                        : "-"}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-amber-700">
                  No visits found for patient.
                </div>
              )}
            </div>

            <div className="bg-slate-50/50 p-6">
              {selectedVisit ? (
                <VitalsForm
                  visitId={selectedVisit.id}
                  visitDate={selectedVisit.date}
                  patient={patient}
                />
              ) : (
                visits &&
                visits.length > 0 && (
                  <div className="text-center py-12 text-slate-400 font-medium border-2 border-dashed border-slate-200 rounded-xl">
                    Please choose a visit to view vitals.
                  </div>
                )
              )}
            </div>
          </FormProvider>
        </div>
      </div>
    </div>
  );
}

function VitalsForm({
  visitId,
  visitDate,
  patient,
}: {
  visitId: string;
  visitDate: Date | string;
  patient: { dateOfBirth: Date | string; gender: SaBaiAPIDomainGenderKey };
}) {
  const {
    reset,
    handleSubmit,
    control,
    formState: { isDirty },
  } = useFormContext<VitalsFormValues>();

  const heightValue = useWatch({ control, name: "height" });
  const weightValue = useWatch({ control, name: "weight" });

  const patientAge = useMemo(() => {
    const atDate = new Date(visitDate);
    const dob = new Date(patient.dateOfBirth);
    return Math.floor(
      (atDate.getTime() - dob.getTime()) / (365.25 * 24 * 60 * 60 * 1000),
    );
  }, [patient.dateOfBirth, visitDate]);

  const chartHeight = heightValue ? parseFloat(String(heightValue)) : null;
  const chartWeight = weightValue ? parseFloat(String(weightValue)) : null;
  const showChart = patientAge >= 2 && patientAge <= 18;

  const systolicValue = useWatch({ control, name: "systolic" });
  const diastolicValue = useWatch({ control, name: "diastolic" });
  const bloodPressureStatus =
    systolicValue != null &&
    systolicValue !== "" &&
    diastolicValue != null &&
    diastolicValue !== ""
      ? classifyBloodPressure(Number(systolicValue), Number(diastolicValue))
      : null;

  // Fetch the visit's vitals. The API responds 400 when the visit has no vitals
  // yet; that is an expected "empty form" state, so disable retries and let the
  // error fall through to a blank form.
  const { data: vitalData, isLoading: vitalsLoading } = useQuery({
    ...saBaiAPIEndpointsVitalsGetByVisitGetEndpointQueryOptions(
      { path: { visitId } },
      apiConfig,
    ),
    enabled: !!visitId,
    retry: false,
  });

  const queryClient = useQueryClient();

  const createVitalsMutation = useMutation({
    ...saBaiAPIEndpointsVitalsCreatePostEndpointMutationOptions(apiConfig),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: saBaiAPIEndpointsVitalsGetByVisitGetEndpointQueryKey({
          path: { visitId },
        }),
      });
      toast.success("Vitals saved successfully!");
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to save vitals."));
    },
  });

  const updateVitalsMutation = useMutation({
    ...saBaiAPIEndpointsVitalsUpdateByVisitPatchEndpointMutationOptions(
      apiConfig,
    ),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: saBaiAPIEndpointsVitalsGetByVisitGetEndpointQueryKey({
          path: { visitId },
        }),
      });
      toast.success("Vitals saved successfully!");
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to save vitals."));
    },
  });

  useEffect(() => {
    if (vitalData) {
      reset({
        ...vitalData,
        visitSelect: visitId.toString(), // Keeps the dropdown populated with the active data
      });
    } else if (!vitalsLoading) {
      reset({
        height: "",
        weight: "",
        temperature: "",
        systolic: "",
        diastolic: "",
        heartRate: "",
        hemocueCount: "",
        diabetesMellitus: null,
        urineTest: "",
        bloodGlucoseNonFasting: "",
        bloodGlucoseFasting: "",
        hba1c: "",
        others: "",
        visitSelect: visitId.toString(), // Keeps the dropdown populated for new records
      });
    }
  }, [vitalData, vitalsLoading, reset, visitId]);

  if (vitalsLoading)
    return <LoadingSpinner message="Loading Vitals" className="p-12" />;

  const onSubmit = (data: VitalsFormValues) => {
    if (!isDirty) {
      toast("No form field changed!");
      return;
    }

    // `null` marks an omitted/cleared measurement. The API expects JSON numbers
    // for the numeric columns, so coerce the form's string values.
    // TODO: the PATCH endpoint only applies non-null fields, so clearing an
    // already-saved measurement cannot be persisted (the previous value stays).
    const payload = {
      visitId: visitId,
      height: data.height ? Number(data.height) : null,
      weight: data.weight ? Number(data.weight) : null,
      temperature: data.temperature ? Number(data.temperature) : null,
      systolic: data.systolic ? Number(data.systolic) : null,
      diastolic: data.diastolic ? Number(data.diastolic) : null,
      heartRate: data.heartRate ? Number(data.heartRate) : null,
      hemocueCount: data.hemocueCount ? Number(data.hemocueCount) : null,
      diabetesMellitus: data.diabetesMellitus,
      urineTest: data.urineTest || null,
      bloodGlucoseNonFasting: data.bloodGlucoseNonFasting
        ? Number(data.bloodGlucoseNonFasting)
        : null,
      bloodGlucoseFasting: data.bloodGlucoseFasting
        ? Number(data.bloodGlucoseFasting)
        : null,
      hba1c: data.hba1c ? Number(data.hba1c) : null,
      others: data.others || null,
    };

    if (!vitalData) {
      createVitalsMutation.mutate({ body: payload });
    } else {
      updateVitalsMutation.mutate({ path: { visitId }, body: payload });
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className={clsx(
        "grid grid-cols-1 gap-6",
        showChart && "min-[1128px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]",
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
              className={clsx(
                "inline-flex items-center rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset",
                bloodPressureStatus === "Pre-HTN"
                  ? "bg-warning-subtle text-warning"
                  : "bg-danger-subtle text-danger",
              )}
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
  );
}

PatientVitalsPage.getLayout = (page: React.ReactNode) =>
  withDefaultLayout(
    <PatientTopMenuLayout getPatientLink={(id) => `/vitals/${id}`}>
      {page}
    </PatientTopMenuLayout>,
  );
