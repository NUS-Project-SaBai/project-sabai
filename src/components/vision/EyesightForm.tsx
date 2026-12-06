import { useMemo, useState } from "react";
import { Eye } from "lucide-react";
import { useSelector } from "@tanstack/react-form";
import { z } from "zod";
import type { Eyesight } from "@/db/schema/vitals";
import { visualAcuitySchema, pinholeSchema } from "@/lib/validation/eyesight";
import { toEyesightPayload } from "@/lib/mappers/eyesight.mapper";
import { trpc } from "@/utils/trpc";
import LoadingSpinner from "@/components/LoadingSpinner";
import { AppPanel } from "@/components/app/AppPanel";
import { Button } from "@/components/ui/button";
import { SnellenGuide } from "@/components/vision/SnellenGuide";
import type { GuideResults } from "@/lib/utils/snellenGuide";
import {
  KeyboardForm,
  SaveBar,
  SaveButton,
  useAppForm,
} from "@/components/form/app-form";
import toast from "react-hot-toast";
import { BLANK_EYESIGHT, EyesightFormValues } from "@/types/eyesight";

// A saved record can hydrate a cleared field as `null`.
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

// Right eye first, as clinicians record it (OD then OS).
const EYE_SECTIONS: {
  title: string;
  /** Visual acuity codes: monospace and capitalised on phone keyboards. */
  acuity?: boolean;
  fields: {
    name: keyof EyesightFormValues;
    label: string;
  }[];
}[] = [
  {
    title: "Visual acuity",
    acuity: true,
    fields: [
      { name: "rightEyeDegree", label: "Right eye degree" },
      { name: "leftEyeDegree", label: "Left eye degree" },
    ],
  },
  {
    title: "Pinhole",
    acuity: true,
    fields: [
      { name: "rightEyePinhole", label: "Right eye pinhole" },
      { name: "leftEyePinhole", label: "Left eye pinhole" },
    ],
  },
  {
    title: "Astigmatism",
    fields: [
      { name: "rightAstigmatism", label: "Right astigmatism" },
      { name: "leftAstigmatism", label: "Left astigmatism" },
    ],
  },
  {
    title: "Prescribed glasses",
    fields: [
      {
        name: "rightPrescribedGlassesDegree",
        label: "Right glasses degree",
      },
      {
        name: "leftPrescribedGlassesDegree",
        label: "Left glasses degree",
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
      // Seed the cache so a second save updates instead of creating a duplicate
      // while the refetch is pending.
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
  const isDirty = useSelector(form.store, (state) => state.isDirty);
  const [guideOpen, setGuideOpen] = useState(false);
  const currentAcuity = useSelector(form.store, (state): GuideResults => ({
    rightEyeDegree: state.values.rightEyeDegree ?? "",
    leftEyeDegree: state.values.leftEyeDegree ?? "",
    rightEyePinhole: state.values.rightEyePinhole ?? "",
    leftEyePinhole: state.values.leftEyePinhole ?? "",
  }));

  function applyGuide(values: Partial<GuideResults>) {
    for (const [key, value] of Object.entries(values) as [
      keyof GuideResults,
      string,
    ][]) {
      form.setFieldValue(key, value);
    }
    setGuideOpen(false);
  }

  return (
    <KeyboardForm onSubmit={form.handleSubmit} aria-label="Vision record">
      <AppPanel
        title="Eyesight"
        description="Right eye first. VA: 6/9, 6/9+2, CF, HM, LP, NLP; pinhole also NI."
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setGuideOpen(true)}
          >
            <Eye aria-hidden />
            Guided test
          </Button>
        }
      >
        <div className="flex flex-col divide-y divide-border">
          {EYE_SECTIONS.map((section) => (
            <div
              key={section.title}
              className="grid grid-cols-2 gap-3 py-3 first:pt-0 md:grid-cols-[11rem_1fr_1fr] md:items-start"
            >
              <h3 className="col-span-2 text-[0.8125rem] font-bold text-chrome md:col-span-1 md:pt-6 touch:text-sm">
                {section.title}
              </h3>
              {section.fields.map((field) => (
                <form.AppField key={field.name} name={field.name}>
                  {(subField) => (
                    <subField.TextField
                      label={field.label}
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      {...(section.acuity && {
                        autoCapitalize: "characters",
                        inputClassName: "font-mono uppercase",
                      })}
                    />
                  )}
                </form.AppField>
              ))}
            </div>
          ))}
          <div className="pt-3">
            <form.AppField name="comments">
              {(field) => <field.TextareaField label="Comments" rows={3} />}
            </form.AppField>
          </div>
        </div>
      </AppPanel>

      <SaveBar dirty={isDirty}>
        <SaveButton label="Save Records" saving={isSubmitting} />
      </SaveBar>
      {guideOpen ? (
        <SnellenGuide
          current={currentAcuity}
          onApply={applyGuide}
          onClose={() => setGuideOpen(false)}
        />
      ) : null}
    </KeyboardForm>
  );
}
