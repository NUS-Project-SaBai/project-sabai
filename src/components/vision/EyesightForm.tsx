import { useMemo, useState } from "react";
import { Eye } from "lucide-react";
import { z } from "zod";
import type { Eyesight } from "@/db/schema/vitals";
import { visualAcuitySchema, pinholeSchema } from "@/lib/validation/eyesight";
import { toEyesightPayload } from "@/lib/mappers/eyesight.mapper";
import { trpc } from "@/utils/trpc";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useAppForm } from "@/components/form/app-form";
import { Button } from "@/components/interactive/Button/Button";
import toast from "react-hot-toast";
import { BLANK_EYESIGHT, EyesightFormValues } from "@/types/eyesight";
import { SnellenGuide } from "@/components/vision/SnellenGuide";
import type { GuideResults } from "@/lib/utils/snellenGuide";

// The form-level schema must describe every key of the form value. The shared
// acuity/pinhole primitives already accept "" (unanswered); add `null` because
// a saved record can hydrate a cleared field as null.
const eyesightFormSchema = z.object({
  leftEyeDegree: visualAcuitySchema.or(z.null()),
  rightEyeDegree: visualAcuitySchema.or(z.null()),
  leftEyePinhole: pinholeSchema.or(z.null()),
  rightEyePinhole: pinholeSchema.or(z.null()),
  leftAstigmatism: z.string().nullish(),
  rightAstigmatism: z.string().nullish(),
  leftPrescribedGlassesDegree: z.string().nullish(),
  rightPrescribedGlassesDegree: z.string().nullish(),
  comments: z.string().nullish(),
});

const EYE_SECTIONS: {
  title: string;
  fields: {
    name: keyof EyesightFormValues;
    label: string;
  }[];
}[] = [
  {
    title: "Visual Acuity (Degree)",
    fields: [
      { name: "leftEyeDegree", label: "Left Eye Degree" },
      { name: "rightEyeDegree", label: "Right Eye Degree" },
    ],
  },
  {
    title: "Pinhole",
    fields: [
      { name: "leftEyePinhole", label: "Left Eye Pinhole" },
      { name: "rightEyePinhole", label: "Right Eye Pinhole" },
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
];

export function EyesightForm({ visitId }: { visitId: number }) {
  const { data: eyesightData, isLoading } =
    trpc.eyesightRouter.getByVisitId.useQuery(
      { visitId },
      { enabled: !!visitId },
    );

  if (isLoading) return <LoadingSpinner message="Loading vision data" />;

  return (
    <EyesightFormBody
      key={visitId}
      visitId={visitId}
      eyesightData={eyesightData ?? null}
    />
  );
}

function EyesightFormBody({
  visitId,
  eyesightData,
}: {
  visitId: number;
  eyesightData: Eyesight | null;
}) {
  const defaultValues: EyesightFormValues = useMemo(
    () => ({ ...BLANK_EYESIGHT, ...eyesightData }),
    [eyesightData],
  );

  const utils = trpc.useUtils();

  const mutationOptions = {
    onSuccess: (saved: Eyesight) => {
      // Write the saved row straight into the cache so a second save updates
      // this record instead of creating a duplicate while a refetch is pending.
      utils.eyesightRouter.getByVisitId.setData({ visitId }, saved);
      utils.eyesightRouter.getByVisitId.invalidate({ visitId });
      toast.success("Vision record saved successfully!");
      form.reset({ ...BLANK_EYESIGHT, ...saved });
    },
    onError: () => toast.error("Failed to save vision record."),
  };

  const createEyesightMutation =
    trpc.eyesightRouter.create.useMutation(mutationOptions);
  const updateEyesightMutation =
    trpc.eyesightRouter.updateByVisitId.useMutation(mutationOptions);

  const form = useAppForm({
    defaultValues,
    validators: { onChange: eyesightFormSchema },
    onSubmit: ({ value, formApi }) => {
      if (!formApi.state.isDirty) {
        toast.error("No form field changed!");
        return;
      }

      const payload = { visitId, ...toEyesightPayload(value) };

      if (!eyesightData) {
        createEyesightMutation.mutate(payload);
      } else {
        updateEyesightMutation.mutate(payload);
      }
    },
  });

  const isSubmitting =
    createEyesightMutation.isPending || updateEyesightMutation.isPending;

  /** Acuity/pinhole snapshot when the guide opened; null while closed. */
  const [guideFrom, setGuideFrom] = useState<GuideResults | null>(null);

  function openGuide() {
    const values = form.store.state.values;
    setGuideFrom({
      rightEyeDegree: values.rightEyeDegree ?? "",
      leftEyeDegree: values.leftEyeDegree ?? "",
      rightEyePinhole: values.rightEyePinhole ?? "",
      leftEyePinhole: values.leftEyePinhole ?? "",
    });
  }

  function applyGuide(values: Partial<GuideResults>) {
    for (const [key, value] of Object.entries(values) as [
      keyof GuideResults,
      string,
    ][]) {
      form.setFieldValue(key, value);
    }
    setGuideFrom(null);
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        form.handleSubmit();
      }}
      className="space-y-8"
    >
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
          onClick={openGuide}
        />
      </div>

      {EYE_SECTIONS.map((section) => (
        <section key={section.title} className="space-y-4">
          <h2 className="text-sm font-semibold text-slate-700">
            {section.title}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {section.fields.map((field) => (
              <form.AppField key={field.name} name={field.name}>
                {(subField) => (
                  <subField.TextField label={field.label} type="text" />
                )}
              </form.AppField>
            ))}
          </div>
        </section>
      ))}

      <section className="space-y-4">
        <form.AppField name="comments">
          {(field) => <field.TextareaField label="Comments" rows={3} />}
        </form.AppField>
      </section>

      <div className="flex justify-end pt-4 border-t border-slate-100">
        <div className="w-full md:w-44">
          <Button
            type="submit"
            title="Save Records"
            colour="emerald"
            variant="filled"
            loading={isSubmitting}
          />
        </div>
      </div>
      {guideFrom ? (
        <SnellenGuide
          current={guideFrom}
          onApply={applyGuide}
          onClose={() => setGuideFrom(null)}
        />
      ) : null}
    </form>
  );
}
