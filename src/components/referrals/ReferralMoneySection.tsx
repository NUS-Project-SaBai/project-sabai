import { useAppForm } from "@/components/form/app-form";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { usePnMemberOptions } from "@/components/referrals/referralFormOptions";
import { useFormMutation } from "@/hooks/useFormMutation";
import { MAX_RIELS, USD_AMOUNT_PATTERN } from "@/server/schemas/referrals";
import { trpc } from "@/utils/trpc";

export type ReferralMoney = {
  id: number;
  // numeric(10, 2) comes back from Postgres as a string, e.g. "12.50".
  amountPaidUsd: string | null;
  amountPaidRiels: number | null;
  memberWhoPaidId: string | null;
};

export const USD_AMOUNT_ERROR = "Enter a USD amount with up to 2 decimals";
export const RIELS_AMOUNT_ERROR = "Enter a whole number of riels";

const isBlank = (value: string) => value.trim() === "";

const usdError = ({ value }: { value: string }) =>
  isBlank(value) || USD_AMOUNT_PATTERN.test(value.trim())
    ? undefined
    : USD_AMOUNT_ERROR;

const rielsError = ({ value }: { value: string }) =>
  isBlank(value) || (/^\d+$/.test(value.trim()) && Number(value) <= MAX_RIELS)
    ? undefined
    : RIELS_AMOUNT_ERROR;

/**
 * Money section of the referral details: how much was paid, in USD and/or
 * riels, and which PN member paid. Saves only the money fields.
 */
export function ReferralMoneySection({
  referral,
}: {
  referral: ReferralMoney;
}) {
  const {
    options: pnMemberOptions,
    isError: isPnMembersError,
    refetch: refetchPnMembers,
  } = usePnMemberOptions(referral.memberWhoPaidId);

  const utils = trpc.useUtils();
  const updateMoney = useFormMutation<{
    id: number;
    amountPaidUsd: string | null;
    amountPaidRiels: number | null;
    memberWhoPaidId: string | null;
  }>(trpc.referralRouter.updateMoney.useMutation, {
    successMessage: "Payment details saved",
    errorMessage: "Failed to save payment details",
    // Refresh in the background; the toast must not wait for the refetch.
    invalidate: () => {
      void utils.referralRouter.getById.invalidate({ id: referral.id });
    },
  });

  const form = useAppForm({
    defaultValues: {
      amountPaidUsd: referral.amountPaidUsd ?? "",
      amountPaidRiels: referral.amountPaidRiels?.toString() ?? "",
      memberWhoPaidId: referral.memberWhoPaidId ?? "",
    },
    onSubmit: ({ value }) => {
      updateMoney.mutate({
        id: referral.id,
        // A string, so the amount reaches the numeric column exactly.
        amountPaidUsd: isBlank(value.amountPaidUsd)
          ? null
          : value.amountPaidUsd.trim(),
        amountPaidRiels: isBlank(value.amountPaidRiels)
          ? null
          : Number(value.amountPaidRiels),
        memberWhoPaidId: value.memberWhoPaidId || null,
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
        <form.AppField
          name="amountPaidUsd"
          validators={{ onChange: usdError, onSubmit: usdError }}
        >
          {(field) => (
            <field.TextField
              label="Amount paid (USD)"
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              placeholder="0.00"
            />
          )}
        </form.AppField>
        <form.AppField
          name="amountPaidRiels"
          validators={{ onChange: rielsError, onSubmit: rielsError }}
        >
          {(field) => (
            <field.TextField
              label="Amount paid (Riels)"
              type="number"
              inputMode="numeric"
              min={0}
              step="1"
              placeholder="0"
            />
          )}
        </form.AppField>
        <div>
          <form.AppField name="memberWhoPaidId">
            {(field) => (
              <field.SelectField
                label="PN member who paid"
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
      </div>

      <div className="flex justify-end border-t border-border pt-3">
        <Button
          type="submit"
          disabled={updateMoney.isPending}
          className="max-sm:w-full"
        >
          {updateMoney.isPending ? (
            <Spinner aria-hidden />
          ) : (
            <Save aria-hidden />
          )}
          Save payment details
        </Button>
      </div>
    </form>
  );
}
