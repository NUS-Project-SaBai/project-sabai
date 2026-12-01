import { FormProvider, useForm, SubmitHandler } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import type { z } from "zod";
import {
  saBaiAPIEndpointsBroadcastsCreatePostEndpointMutationOptions,
  saBaiAPIEndpointsBroadcastsListGetEndpointQueryKey,
  saBaiAPIEndpointsBroadcastsPublishPostEndpointMutationOptions,
} from "@sabai/sdk/hooks";
import { apiConfig } from "@/lib/api/config";
import { getApiErrorMessage } from "@/lib/api/errors";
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

  const queryClient = useQueryClient();

  const createMutation = useMutation(
    saBaiAPIEndpointsBroadcastsCreatePostEndpointMutationOptions(apiConfig),
  );
  const publishMutation = useMutation(
    saBaiAPIEndpointsBroadcastsPublishPostEndpointMutationOptions(apiConfig),
  );
  const isSending = createMutation.isPending || publishMutation.isPending;

  // The API stores a broadcast first and publishes it (live event and push) in
  // a second call, so sending is create followed by publish.
  const handleSubmit: SubmitHandler<SendBroadcastOutput> = async (data) => {
    try {
      const created = await createMutation.mutateAsync({ body: data });
      await publishMutation.mutateAsync({ path: { id: created.id } });
      toast.success("Broadcast sent!");
      form.reset();
    } catch (err) {
      // Keep the form values so the sender can retry.
      console.error(err);
      toast.error(getApiErrorMessage(err, "Failed to send broadcast."));
    } finally {
      queryClient.invalidateQueries({
        queryKey: saBaiAPIEndpointsBroadcastsListGetEndpointQueryKey(),
      });
    }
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
          title={isSending ? "Sending..." : "Send broadcast"}
          loading={isSending}
        />
      </form>
    </FormProvider>
  );
}
