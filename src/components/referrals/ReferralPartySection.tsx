import { FormProvider, useForm } from "react-hook-form";
import { RHFDropdown } from "@/components/interactive/RHF/RHFDropdown";
import { RHFTextArea } from "@/components/interactive/RHF/RHFTextArea";
import { Button } from "@/components/interactive/Button/Button";
import { FormCheckbox } from "@/components/referrals/FormCheckbox";
import { usePnMemberOptions } from "@/components/referrals/referralFormOptions";
import { trpc } from "@/utils/trpc";
import { useFormMutation } from "@/hooks/useFormMutation";

export type ReferralParty = {
  id: number;
  memberOnRunId: string | null;
  presentAtReferralParty: boolean;
  referralOutcome: string | null;
  followUp: boolean;
  doctorsUpdated: boolean;
};

type PartyFormValues = {
  memberOnRunId: string;
  presentAtReferralParty: boolean;
  referralOutcome: string;
  followUp: boolean;
  doctorsUpdated: boolean;
};

/**
 * Referral party section of the referral details accordion: who from PN was
 * on the run, whether the patient turned up, the outcome, and the follow-up
 * checks. Saves only the party fields.
 */
export function ReferralPartySection({
  referral,
}: {
  referral: ReferralParty;
}) {
  const {
    options: pnMemberOptions,
    isError: isPnMembersError,
    refetch: refetchPnMembers,
  } = usePnMemberOptions(referral.memberOnRunId);

  const utils = trpc.useUtils();
  const updateParty = useFormMutation<{
    id: number;
    memberOnRunId: string | null;
    presentAtReferralParty: boolean;
    referralOutcome: string;
    followUp: boolean;
    doctorsUpdated: boolean;
  }>(trpc.referralRouter.updateParty.useMutation, {
    successMessage: "Referral party details saved",
    errorMessage: "Failed to save referral party details",
    // Refresh in the background; the toast must not wait for the refetch.
    invalidate: () => {
      void utils.referralRouter.getById.invalidate({ id: referral.id });
    },
  });

  const methods = useForm<PartyFormValues>({
    defaultValues: {
      memberOnRunId: referral.memberOnRunId ?? "",
      presentAtReferralParty: referral.presentAtReferralParty,
      referralOutcome: referral.referralOutcome ?? "",
      followUp: referral.followUp,
      doctorsUpdated: referral.doctorsUpdated,
    },
  });

  const onSubmit = (data: PartyFormValues) => {
    updateParty.mutate({
      id: referral.id,
      memberOnRunId: data.memberOnRunId || null,
      presentAtReferralParty: data.presentAtReferralParty,
      referralOutcome: data.referralOutcome,
      followUp: data.followUp,
      doctorsUpdated: data.doctorsUpdated,
    });
  };

  return (
    <FormProvider {...methods}>
      <form
        onSubmit={methods.handleSubmit(onSubmit)}
        className="space-y-2 pt-6"
        noValidate
      >
        <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
          <div>
            <RHFDropdown
              name="memberOnRunId"
              label="PN member on run"
              dropdownOptions={pnMemberOptions}
              placeholder="Select a PN member"
            />
            {isPnMembersError && (
              <p className="mt-1 text-sm text-red-500">
                Failed to load PN members.{" "}
                <button
                  type="button"
                  onClick={refetchPnMembers}
                  className="font-medium underline hover:no-underline"
                >
                  Retry
                </button>
              </p>
            )}
          </div>
          <div className="flex items-end pb-2">
            <FormCheckbox
              name="presentAtReferralParty"
              label="Present at referral party"
            />
          </div>
        </div>

        <div className="pt-2">
          <RHFTextArea
            name="referralOutcome"
            label="Referral outcome"
            rows={4}
            placeholder="Type the outcome of the referral..."
          />
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:gap-8">
          <FormCheckbox name="followUp" label="Follow up" />
          <FormCheckbox name="doctorsUpdated" label="Doctors updated" />
        </div>

        <div className="flex justify-end pt-2">
          <div className="w-full sm:w-44">
            <Button
              type="submit"
              title="Save"
              colour="emerald"
              variant="filled"
              loading={updateParty.isPending}
            />
          </div>
        </div>
      </form>
    </FormProvider>
  );
}
