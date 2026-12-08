import { RegisterOptions, useFormContext, useWatch } from "react-hook-form";
import { useEffect, useState } from "react";
import { Eye } from "lucide-react";
import type { Eyesight } from "@/db/schema/vitals";
import { visualAcuitySchema, pinholeSchema } from "@/lib/validation/eyesight";
import { toEyesightPayload } from "@/lib/mappers/eyesight.mapper";
import { trpc } from "@/utils/trpc";
import LoadingSpinner from "@/components/LoadingSpinner";
import { RHFInput } from "@/components/interactive/RHF/RHFInput";
import { RHFTextArea } from "@/components/interactive/RHF/RHFTextArea";
import { Button } from "@/components/interactive/Button/Button";
import toast from "react-hot-toast";
import { BLANK_EYESIGHT, EyesightFormValues } from "@/types/eyesight";
import { SnellenGuide } from "@/components/vision/SnellenGuide";
import {
  ACUITY_FIELDS,
  legacyLowVisionAnswers,
  lowVisionAcuity,
  needsLowVisionChecks,
  type AcuityField,
  type LowVisionAnswers,
} from "@/lib/utils/lowVision";
import type { GuideResults } from "@/lib/utils/snellenGuide";

// Validate a Visual Acuity field against the shared Zod schema so the client
// and server enforce the exact same rule. Returns true when valid, or the
// error message string RHF should display.
const validateVisualAcuity: RegisterOptions["validate"] = (value) => {
  const result = visualAcuitySchema.safeParse(value ?? "");
  return result.success || result.error.issues[0]?.message;
};

const validatePinhole: RegisterOptions["validate"] = (value) => {
  const result = pinholeSchema.safeParse(value ?? "");
  return result.success || result.error.issues[0]?.message;
};

const EYE_SECTIONS: {
  title: string;
  fields: {
    name: keyof EyesightFormValues;
    label: string;
    registerOptions?: RegisterOptions;
  }[];
}[] = [
  {
    title: "Visual Acuity (Degree)",
    fields: [
      {
        name: "leftEyeDegree",
        label: "Left Eye Degree",
        registerOptions: { validate: validateVisualAcuity },
      },
      {
        name: "rightEyeDegree",
        label: "Right Eye Degree",
        registerOptions: { validate: validateVisualAcuity },
      },
    ],
  },
  {
    title: "Pinhole",
    fields: [
      {
        name: "leftEyePinhole",
        label: "Left Eye Pinhole",
        registerOptions: { validate: validatePinhole },
      },
      {
        name: "rightEyePinhole",
        label: "Right Eye Pinhole",
        registerOptions: { validate: validatePinhole },
      },
    ],
  },
  {
    title: "Astigmatism",
    fields: [
      { name: "leftAstigmatism", label: "Left Astigmatism" },
      { name: "rightAstigmatism", label: "Right Astigmatism" },
    ],
  },
  {
    title: "Prescribed Glasses (Degree)",
    fields: [
      {
        name: "leftPrescribedGlassesDegree",
        label: "Left Prescribed Glasses Degree",
      },
      {
        name: "rightPrescribedGlassesDegree",
        label: "Right Prescribed Glasses Degree",
      },
    ],
  },
  {
    title: "Visual Acuity After Glasses",
    fields: [
      {
        name: "rightEyeDegreeAfterGlasses",
        label: "Right Eye After Glasses",
        registerOptions: { validate: validateVisualAcuity },
      },
      {
        name: "leftEyeDegreeAfterGlasses",
        label: "Left Eye After Glasses",
        registerOptions: { validate: validateVisualAcuity },
      },
    ],
  },
];

function LowVisionControls({
  name,
  label,
}: {
  name: AcuityField;
  label: string;
}) {
  const { control, getValues, setValue } = useFormContext<EyesightFormValues>();
  const value = useWatch({ control, name })?.trim().toUpperCase() ?? "";
  const results = useWatch({ control, name: "lowVisionResults" });
  const answers = results?.[name] ?? legacyLowVisionAnswers(value);
  const disabled = value.startsWith("6/") && !needsLowVisionChecks(value);
  function record(check: keyof LowVisionAnswers, answer: boolean) {
    const updated = { ...answers, [check]: answer };
    setValue(
      "lowVisionResults",
      {
        ...getValues("lowVisionResults"),
        [name]: updated,
      },
      { shouldDirty: true },
    );
    setValue(
      name,
      needsLowVisionChecks(value) ? value : lowVisionAcuity(updated),
      {
        shouldDirty: true,
        shouldValidate: true,
      },
    );
  }
  return (
    <fieldset className="mt-3 space-y-2">
      <legend className="text-sm font-medium">{label}: low vision</legend>
      <p className="text-xs text-slate-600">
        For 6/60, 6/120, or an unreadable top row, complete all three checks.
      </p>
      {(
        [
          ["fingers", "Counting fingers"],
          ["hand", "Hand movement"],
          ["light", "Light perception"],
        ] as const
      ).map(([check, title]) => (
        <div
          key={check}
          role="group"
          aria-label={title}
          className="flex flex-wrap items-center gap-2 text-sm"
        >
          <span>{title}</span>
          {[true, false].map((answer) => (
            <button
              key={String(answer)}
              type="button"
              disabled={disabled}
              aria-pressed={!disabled && answers[check] === answer}
              className="rounded border px-3 py-1 aria-pressed:bg-blue-100 disabled:opacity-40"
              onClick={() => record(check, answer)}
            >
              {answer ? "Yes" : "No"}
            </button>
          ))}
        </div>
      ))}
    </fieldset>
  );
}

export function EyesightForm({ visitId }: { visitId: number }) {
  const {
    handleSubmit,
    formState: { isDirty },
    reset,
    getValues,
    setValue,
  } = useFormContext<EyesightFormValues>();
  /** The form's acuity and pinhole values when the guide opened; null while it is closed. */
  const [guideFrom, setGuideFrom] = useState<{
    afterGlasses: boolean;
    current: GuideResults;
  } | null>(null);

  const { data: eyesightData, isLoading: eyesightLoading } =
    trpc.eyesightRouter.getByVisitId.useQuery(
      { visitId },
      { enabled: !!visitId },
    );

  const utils = trpc.useUtils();

  const mutationOptions = {
    onSuccess: (saved: Eyesight) => {
      // Write the saved row straight into the cache so a second save updates
      // this record instead of creating a duplicate while a refetch is pending.
      utils.eyesightRouter.getByVisitId.setData({ visitId }, saved);
      utils.eyesightRouter.getByVisitId.invalidate({ visitId });
      toast.success("Vision record saved successfully!");
      reset({ ...BLANK_EYESIGHT, ...saved });
    },
    onError: () => toast.error("Failed to save vision record."),
  };

  const createEyesightMutation =
    trpc.eyesightRouter.create.useMutation(mutationOptions);
  const updateEyesightMutation =
    trpc.eyesightRouter.updateByVisitId.useMutation(mutationOptions);

  useEffect(() => {
    if (eyesightLoading) return;
    reset({ ...BLANK_EYESIGHT, ...eyesightData });
  }, [eyesightData, eyesightLoading, reset]);

  if (eyesightLoading) return <LoadingSpinner message="Loading vision data" />;

  function openGuide(afterGlasses = false) {
    const values = getValues();
    setGuideFrom({
      afterGlasses,
      current: {
        rightEyeDegree:
          (afterGlasses
            ? values.rightEyeDegreeAfterGlasses
            : values.rightEyeDegree) ?? "",
        leftEyeDegree:
          (afterGlasses
            ? values.leftEyeDegreeAfterGlasses
            : values.leftEyeDegree) ?? "",
        rightEyePinhole: afterGlasses ? "" : (values.rightEyePinhole ?? ""),
        leftEyePinhole: afterGlasses ? "" : (values.leftEyePinhole ?? ""),
      },
    });
  }

  function applyGuide(values: Partial<GuideResults>) {
    for (const eye of ["right", "left"] as const) {
      const acuity = values[`${eye}EyeDegree`];
      if (acuity === undefined) continue;
      const field: AcuityField = guideFrom?.afterGlasses
        ? `${eye}EyeDegreeAfterGlasses`
        : `${eye}EyeDegree`;
      setValue(field, acuity, { shouldDirty: true, shouldValidate: true });
      setValue(
        "lowVisionResults",
        {
          ...getValues("lowVisionResults"),
          [field]: values.lowVision?.[eye] ?? null,
        },
        { shouldDirty: true },
      );
      if (!guideFrom?.afterGlasses) {
        const pinhole = `${eye}EyePinhole` as const;
        setValue(pinhole, values[pinhole] ?? "", {
          shouldDirty: true,
          shouldValidate: true,
        });
      }
    }
    setGuideFrom(null);
  }

  const onSubmit = (data: EyesightFormValues) => {
    if (!isDirty) {
      toast.error("No form field changed!");
      return;
    }

    for (const field of ACUITY_FIELDS) {
      if (!needsLowVisionChecks(data[field] ?? "")) continue;
      const answers = data.lowVisionResults?.[field];
      const previous = eyesightData?.lowVisionResults?.[field];
      const checks = ["fingers", "hand", "light"] as const;
      const changed =
        data[field] !== eyesightData?.[field] ||
        checks.some((check) => answers?.[check] !== previous?.[check]);
      if (
        changed &&
        checks.some((check) => typeof answers?.[check] !== "boolean")
      ) {
        const label = EYE_SECTIONS.flatMap((section) => section.fields).find(
          (item) => item.name === field,
        )?.label;
        toast.error(
          `Complete counting fingers, hand movement, and light perception for ${label} before saving.`,
        );
        return;
      }
    }

    const payload = { visitId, ...toEyesightPayload(data) };

    if (!eyesightData) {
      createEyesightMutation.mutate(payload);
    } else {
      updateEyesightMutation.mutate(payload);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Not sure how to measure? The guided test walks you through the Snellen
          chart, right eye first.
        </p>
        <Button
          title="Guided test"
          icon={<Eye aria-hidden className="size-4" />}
          colour="white"
          variant="outline"
          size="small"
          onClick={() => openGuide()}
        />
      </div>

      {EYE_SECTIONS.map((section) => (
        <section key={section.title} className="space-y-4">
          <h2 className="text-sm font-semibold text-slate-700">
            {section.title}
          </h2>
          {section.title === "Visual Acuity After Glasses" && (
            <Button
              title="Guided test after glasses"
              icon={<Eye aria-hidden className="size-4" />}
              colour="white"
              variant="outline"
              size="small"
              onClick={() => openGuide(true)}
            />
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {section.fields.map((field) => (
              <div key={field.name}>
                <RHFInput
                  name={field.name}
                  label={field.label}
                  type="text"
                  registerOptions={{
                    ...field.registerOptions,
                    onChange: () => {
                      if (field.name.includes("EyeDegree")) {
                        setValue(
                          "lowVisionResults",
                          {
                            ...getValues("lowVisionResults"),
                            [field.name]: null,
                          },
                          { shouldDirty: true },
                        );
                      }
                    },
                  }}
                />
                {(field.name === "leftEyeDegree" ||
                  field.name === "rightEyeDegree" ||
                  field.name === "leftEyeDegreeAfterGlasses" ||
                  field.name === "rightEyeDegreeAfterGlasses") && (
                  <LowVisionControls name={field.name} label={field.label} />
                )}
              </div>
            ))}
          </div>
        </section>
      ))}

      <section className="space-y-4">
        <RHFTextArea name="comments" label="Comments" rows={3} />
      </section>

      <div className="flex justify-end pt-4 border-t border-slate-100">
        <div className="w-full md:w-44">
          <Button
            type="submit"
            title="Save Records"
            colour="emerald"
            variant="filled"
            loading={
              createEyesightMutation.isPending ||
              updateEyesightMutation.isPending
            }
          />
        </div>
      </div>
      {guideFrom ? (
        <SnellenGuide
          current={guideFrom.current}
          afterGlasses={guideFrom.afterGlasses}
          onApply={applyGuide}
          onClose={() => setGuideFrom(null)}
        />
      ) : null}
    </form>
  );
}
