import type { z } from "zod";
import { useAppForm } from "@/components/form/app-form";
import { trpc } from "@/utils/trpc";
import { useFormMutation } from "@/hooks/useFormMutation";
import { Button } from "@/components/interactive/Button/Button";
import {
  BROADCAST_BODY_MAX_LENGTH,
  BROADCAST_SEVERITIES,
  BROADCAST_SEVERITY_LABELS,
  BROADCAST_TITLE_MAX_LENGTH,
} from "@/lib/constants/broadcasts";
import {
  sendBroadcastSchema,
  type SendBroadcastInput,
} from "@/lib/validation/broadcasts";

type SendBroadcastOutput = z.output<typeof sendBroadcastSchema>;

const DEFAULT_VALUES: SendBroadcastInput = {
  title: "",
  body: "",
  severity: "info",
};

const SEVERITY_OPTIONS = BROADCAST_SEVERITIES.map((severity) => ({
  label: BROADCAST_SEVERITY_LABELS[severity],
  value: severity,
}));

export default function ComposeBroadcastForm() {
  const form = useAppForm({
    defaultValues: DEFAULT_VALUES,
    validators: { onChange: sendBroadcastSchema },
    onSubmit: ({ value }) => {
      sendMutation.mutate(sendBroadcastSchema.parse(value));
    },
  });

  const sendMutation = useFormMutation<SendBroadcastOutput>(
    trpc.broadcastsRouter.send.useMutation,
    {
      successMessage: "Broadcast sent!",
      errorMessage: "Failed to send broadcast.",
      // The Realtime event owns the history refresh: the sender's own
      // BroadcastListener writes the pushed row into the cached list.
      // Keep the form values so the sender can retry.
      onSuccess: () => form.reset(),
    },
  );

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
      noValidate
    >
      <form.AppField name="title">
        {(field) => (
          <field.TextField
            label="Title"
            isRequired
            maxLength={BROADCAST_TITLE_MAX_LENGTH}
            placeholder="e.g. Paracetamol stock running low"
          />
        )}
      </form.AppField>
      <form.AppField name="body">
        {(field) => (
          <field.TextareaField
            label="Message"
            isRequired
            rows={4}
            maxLength={BROADCAST_BODY_MAX_LENGTH}
            placeholder="e.g. To those doing consults: please dispense paracetamol conservatively (max 10 tablets per patient)."
          />
        )}
      </form.AppField>
      <form.AppField name="severity">
        {(field) => (
          <field.RadioGroupField
            label="Severity"
            options={SEVERITY_OPTIONS}
            isRequired
          />
        )}
      </form.AppField>
      <Button
        colour="emerald"
        type="submit"
        className="self-end"
        title={sendMutation.isPending ? "Sending…" : "Send broadcast"}
        loading={sendMutation.isPending}
      />
    </form>
  );
}
