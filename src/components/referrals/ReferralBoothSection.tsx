import { useId } from "react";
import toast from "react-hot-toast";
import { useAppForm, type DropdownOption } from "@/components/form/app-form";
import { Button } from "@/components/interactive/Button/Button";
import { Tooltip } from "@/components/interactive/Tooltip";
import { FormCheckbox } from "@/components/referrals/FormCheckbox";
import {
  LOADING_OPTIONS,
  NOT_SELECTED,
  usePnMemberOptions,
} from "@/components/referrals/referralFormOptions";
import type { GuardiansContacted } from "@/lib/constants/referralGuardiansContacted";
import {
  REFERRAL_SERVICE_CLASSES,
  REFERRAL_SERVICE_CLASS_LABELS,
  type ReferralServiceClass,
} from "@/lib/constants/referralServiceClasses";
import { PEDIATRIC_AGE_THRESHOLD } from "@/lib/constants/patients";
import { calculateAge } from "@/lib/utils/patient";
import { trpc } from "@/utils/trpc";
import {
  boothFormSchema,
  type BoothFormInput,
} from "@/server/schemas/referrals";

export const GUARDIANS_NOT_APPLICABLE_TOOLTIP =
  "Not applicable as the patient is an adult.";

export type ReferralBooth = {
  id: number;
  createdAt: Date;
  patientDateOfBirth: Date;
  referredToId: string | null;
  memberInChargeId: string | null;
  guardiansContacted: GuardiansContacted | null;
  classOfService: ReferralServiceClass | null;
  descriptionOfService: string | null;
  patientSummaryFromScreening: string | null;
  remarksAtBooth: string | null;
};

/**
 * Referral booth section of the referral details accordion: where the patient
 * is referred to and what for, who at the booth is in charge, and notes taken
 * at the booth. Saves only the booth fields.
 *
 * Guardians contacted is a checkbox for minors. For adults (age on the day of
 * the referral) it is disabled and saved as NotApplicable.
 */
export function ReferralBoothSection({
  referral,
}: {
  referral: ReferralBooth;
}) {
  const guardiansTooltipId = useId();
  const isAdult =
    calculateAge(referral.patientDateOfBirth, referral.createdAt) >=
    PEDIATRIC_AGE_THRESHOLD;

  const {
    data: partners,
    isLoading: isLoadingPartners,
    isError: isPartnersError,
    refetch: refetchPartners,
  } = trpc.referralPartnersRouter.list.useQuery();
  const {
    options: pnMemberOptions,
    isError: isPnMembersError,
    refetch: refetchPnMembers,
  } = usePnMemberOptions(referral.memberInChargeId);

  const utils = trpc.useUtils();
  const updateBooth = trpc.referralRouter.updateBooth.useMutation({
    onSuccess: () => {
      // Refresh in the background so the toast is not delayed by a refetch.
      void utils.referralRouter.getById.invalidate({ id: referral.id });
      toast.success("Referral booth details saved");
    },
    onError: () => toast.error("Failed to save referral booth details"),
  });

  const defaultValues: BoothFormInput = {
    referredToId: referral.referredToId ?? "",
    classOfService: referral.classOfService ?? "",
    memberInChargeId: referral.memberInChargeId ?? "",
    guardiansContacted: referral.guardiansContacted === "Yes",
    descriptionOfService: referral.descriptionOfService ?? "",
    patientSummaryFromScreening: referral.patientSummaryFromScreening ?? "",
    remarksAtBooth: referral.remarksAtBooth ?? "",
  };

  const form = useAppForm({
    defaultValues,
    validators: { onChange: boothFormSchema },
    onSubmit: ({ value }) => {
      const data = boothFormSchema.parse(value);
      const guardiansContacted: GuardiansContacted = isAdult
        ? "NotApplicable"
        : data.guardiansContacted
          ? "Yes"
          : "No";

      updateBooth.mutate({
        id: referral.id,
        ...data,
        guardiansContacted,
      });
    },
  });

  // Only active partners can be picked, but keep the one already saved on this
  // referral so it still shows if it has since been deactivated.
  const partnerOptions: DropdownOption[] = [
    NOT_SELECTED,
    ...(isLoadingPartners ? [LOADING_OPTIONS] : []),
    ...(partners ?? [])
      .filter((p) => p.isActive || p.id === referral.referredToId)
      .map((p) => ({
        label: p.isActive ? p.name : `${p.name} (inactive)`,
        value: p.id,
      })),
  ];

  const serviceClassOptions: DropdownOption[] = [
    NOT_SELECTED,
    ...REFERRAL_SERVICE_CLASSES.map((serviceClass) => ({
      label: REFERRAL_SERVICE_CLASS_LABELS[serviceClass],
      value: serviceClass,
    })),
  ];

  const guardiansCheckbox = (
    <FormCheckbox
      label="Guardians contacted"
      disabled={isAdult}
      describedBy={isAdult ? guardiansTooltipId : undefined}
    />
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
      className="space-y-2 pt-6"
      noValidate
    >
      <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
        <div>
          <form.AppField name="referredToId">
            {(field) => (
              <field.SelectField
                label="Clinic referred to"
                dropdownOptions={partnerOptions}
                placeholder="Select a clinic"
              />
            )}
          </form.AppField>
          {isPartnersError && (
            <p className="mt-1 text-sm text-red-500">
              Failed to load clinics.{" "}
              <button
                type="button"
                onClick={() => refetchPartners()}
                className="font-medium underline hover:no-underline"
              >
                Retry
              </button>
            </p>
          )}
        </div>
        <form.AppField name="classOfService">
          {(field) => (
            <field.SelectField
              label="Class of service"
              dropdownOptions={serviceClassOptions}
              placeholder="Select a class of service"
            />
          )}
        </form.AppField>
        <div>
          <form.AppField name="memberInChargeId">
            {(field) => (
              <field.SelectField
                label="PN member in charge"
                dropdownOptions={pnMemberOptions}
                placeholder="Select a PN member"
              />
            )}
          </form.AppField>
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
          <form.AppField name="guardiansContacted">
            {() =>
              isAdult ? (
                <Tooltip
                  id={guardiansTooltipId}
                  content={GUARDIANS_NOT_APPLICABLE_TOOLTIP}
                >
                  {guardiansCheckbox}
                </Tooltip>
              ) : (
                guardiansCheckbox
              )
            }
          </form.AppField>
        </div>
      </div>

      <div className="pt-2">
        <form.AppField name="descriptionOfService">
          {(field) => (
            <field.TextareaField
              label="Description of service"
              rows={3}
              placeholder="Describe the service the patient is referred for..."
            />
          )}
        </form.AppField>
        <form.AppField name="patientSummaryFromScreening">
          {(field) => (
            <field.TextareaField
              label="Patient summary from screening"
              rows={3}
              placeholder="Summarise the patient from screening..."
            />
          )}
        </form.AppField>
        <form.AppField name="remarksAtBooth">
          {(field) => (
            <field.TextareaField
              label="Remarks"
              rows={3}
              placeholder="Type any remarks from the booth..."
            />
          )}
        </form.AppField>
      </div>

      <div className="flex justify-end">
        <div className="w-full sm:w-44">
          <Button
            type="submit"
            title="Save"
            colour="emerald"
            variant="filled"
            loading={updateBooth.isPending}
          />
        </div>
      </div>
    </form>
  );
}
