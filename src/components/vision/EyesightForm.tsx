import { useMemo, useState } from "react";
import { Eye } from "lucide-react";
import { useSelector } from "@tanstack/react-form";
import { z } from "zod";
import type { Eyesight } from "@/db/schema/vitals";
import { visualAcuitySchema, pinholeSchema } from "@/lib/validation/eyesight";
import { toEyesightPayload } from "@/lib/mappers/eyesight.mapper";
import { trpc } from "@/utils/trpc";
import QueryStateView from "@/components/interactive/QueryStateView";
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
import {
  useFormChanged,
  useStationRecord,
} from "@/components/form/use-station-record";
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

const toFormValues = (record: Eyesight | null): EyesightFormValues => ({
  ...BLANK_EYESIGHT,
  ...record,
});

export function EyesightForm({ visitId }: { visitId: number }) {
  const query = trpc.eyesightRouter.getByVisitId.useQuery(
    { visitId },
    { enabled: !!visitId },
  );

  // A failed load is an error, never a blank form: saving a blank form would
  // overwrite the record it failed to load.
  return (
    <QueryStateView
      query={query}
      // `null` is "no vision record yet": a blank form that creates it.
      isEmpty={() => false}
      emptyMessage=""
      loadingMessage="Loading vision data"
      errorMessage="The vision record for this visit could not be loaded. Check the connection and try again."
      onRetry={() => void query.refetch()}
    >
      {(eyesight) => (
        <EyesightFormBody key={visitId} visitId={visitId} loaded={eyesight} />
      )}
    </QueryStateView>
  );
}

function EyesightFormBody({
  visitId,
  loaded,
}: {
  visitId: number;
  loaded: Eyesight | null;
}) {
  const utils = trpc.useUtils();
  const station = useStationRecord<Eyesight, EyesightFormValues>({
    loaded,
    toFormValues,
    onSaved: (saved) => {
      // Seed the cache so a second save updates instead of creating a duplicate
      // while the refetch is pending.
      utils.eyesightRouter.getByVisitId.setData({ visitId }, saved);
      void utils.eyesightRouter.getByVisitId.invalidate({ visitId });
      toast.success("Vision record saved successfully!");
    },
    errorMessage: "Failed to save vision record.",
    reload: () =>
      void utils.eyesightRouter.getByVisitId.invalidate({ visitId }),
  });
  const defaultValues = useMemo(
    () => toFormValues(station.record),
    [station.record],
  );

  const createEyesightMutation = trpc.eyesightRouter.create.useMutation(
    station.mutationOptions,
  );
  const updateEyesightMutation =
    trpc.eyesightRouter.updateByVisitId.useMutation(station.mutationOptions);

  const form = useAppForm({
    defaultValues,
    validators: { onChange: eyesightFormSchema },
    onSubmit: ({ value, formApi }) =>
      station.submit({
        form: formApi,
        values: value,
        baseline: defaultValues,
        save: (record) => {
          const payload = { visitId, ...toEyesightPayload(value) };
          if (record) updateEyesightMutation.mutate(payload);
          else createEyesightMutation.mutate(payload);
        },
      }),
  });

  const isDirty = useFormChanged(form, defaultValues);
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
    <KeyboardForm
      onSubmit={form.handleSubmit}
      busy={station.saving}
      aria-label="Vision record"
    >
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

      <SaveBar dirty={isDirty} status={station.status}>
        <SaveButton label="Save Records" saving={station.saving} />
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
