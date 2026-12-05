import { FormProvider, useForm, SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { trpc } from "@/utils/trpc";
import { useFormMutation } from "@/hooks/useFormMutation";
import { RHFInput } from "@/components/interactive/RHF/RHFInput";
import { RHFTextArea } from "@/components/interactive/RHF/RHFTextArea";
import {
  RHFRadio,
  type RadioOption,
} from "@/components/interactive/RHF/RHFRadio";
import { Button } from "@/components/interactive/Button/Button";
import {
  BROADCAST_BODY_MAX_LENGTH,
  BROADCAST_SEVERITIES,
  BROADCAST_SEVERITY_LABELS,
  BROADCAST_TITLE_MAX_LENGTH,
  type BroadcastSeverity,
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

const SEVERITY_OPTIONS: RadioOption<BroadcastSeverity>[] =
  BROADCAST_SEVERITIES.map((severity) => ({
    label: BROADCAST_SEVERITY_LABELS[severity],
    value: severity,
  }));

export default function ComposeBroadcastForm() {
  const form = useForm<SendBroadcastInput, unknown, SendBroadcastOutput>({
    resolver: zodResolver(sendBroadcastSchema),
    defaultValues: DEFAULT_VALUES,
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

  const handleSubmit: SubmitHandler<SendBroadcastOutput> = (data) => {
    sendMutation.mutate(data);
  };

  return (
    <FormProvider {...form}>
      <form
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit(handleSubmit)}
        noValidate
      >
        <RHFInput
          name="title"
          label="Title"
          type="text"
          isRequired
          maxLength={BROADCAST_TITLE_MAX_LENGTH}
          placeholder="e.g. Paracetamol stock running low"
        />
        <RHFTextArea
          name="body"
          label="Message"
          isRequired
          rows={4}
          maxLength={BROADCAST_BODY_MAX_LENGTH}
          placeholder="e.g. To those doing consults: please dispense paracetamol conservatively (max 10 tablets per patient)."
        />
        <RHFRadio
          name="severity"
          label="Severity"
          radioOptions={SEVERITY_OPTIONS}
          inline
          isRequired
        />
        <Button
          colour="emerald"
          type="submit"
          className="self-end"
          title={sendMutation.isPending ? "Sending..." : "Send broadcast"}
          loading={sendMutation.isPending}
        />
      </form>
    </FormProvider>
  );
}
