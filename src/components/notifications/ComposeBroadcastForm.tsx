import type { z } from "zod";
import { useAppForm } from "@/components/form/app-form";
import { trpc } from "@/utils/trpc";
import { useFormMutation } from "@/hooks/useFormMutation";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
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
      // No invalidate: the sender's BroadcastListener adds the pushed row.
      onSuccess: () => form.reset(),
    },
  );

  return (
    <form
      className="flex flex-col gap-3"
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
      <div className="flex justify-end border-t border-border pt-3">
        <Button
          type="submit"
          disabled={sendMutation.isPending}
          className="max-sm:w-full"
        >
          {sendMutation.isPending ? (
            <Spinner aria-hidden />
          ) : (
            <Send aria-hidden />
          )}
          {sendMutation.isPending ? "Sending…" : "Send broadcast"}
        </Button>
      </div>
    </form>
  );
}
