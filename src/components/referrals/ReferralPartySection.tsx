import { useAppForm } from "@/components/form/app-form";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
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
    invalidate: () =>
      utils.referralRouter.getById.invalidate({ id: referral.id }),
  });

  const form = useAppForm({
    defaultValues: {
      memberOnRunId: referral.memberOnRunId ?? "",
      presentAtReferralParty: referral.presentAtReferralParty,
      referralOutcome: referral.referralOutcome ?? "",
      followUp: referral.followUp,
      doctorsUpdated: referral.doctorsUpdated,
    },
    onSubmit: ({ value }) => {
      updateParty.mutate({
        id: referral.id,
        ...value,
        memberOnRunId: value.memberOnRunId || null,
      });
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
      className="flex flex-col gap-3"
      noValidate
    >
      <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
        <div>
          <form.AppField name="memberOnRunId">
            {(field) => (
              <field.SelectField
                label="PN member on run"
                searchPlaceholder="Search PN members…"
                dropdownOptions={pnMemberOptions}
                placeholder="Select a PN member"
              />
            )}
          </form.AppField>
          {isPnMembersError && (
            <p className="mt-1 text-sm text-destructive">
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
        <div className="flex items-end">
          <form.AppField name="presentAtReferralParty">
            {() => <FormCheckbox label="Present at referral party" />}
          </form.AppField>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <form.AppField name="referralOutcome">
          {(field) => (
            <field.TextareaField
              label="Referral outcome"
              rows={4}
              placeholder="Type the outcome of the referral..."
            />
          )}
        </form.AppField>
      </div>

      <div className="flex flex-col sm:flex-row sm:gap-8">
        <form.AppField name="followUp">
          {() => <FormCheckbox label="Follow up" />}
        </form.AppField>
        <form.AppField name="doctorsUpdated">
          {() => <FormCheckbox label="Doctors updated" />}
        </form.AppField>
      </div>

      <div className="flex justify-end border-t border-border pt-3">
        <Button
          type="submit"
          disabled={updateParty.isPending}
          className="max-sm:w-full"
        >
          {updateParty.isPending ? (
            <Spinner aria-hidden />
          ) : (
            <Save aria-hidden />
          )}
          Save party details
        </Button>
      </div>
    </form>
  );
}
