import { useId } from "react";
import { z } from "zod";
import toast from "react-hot-toast";
import { cn } from "cn";
import { useAppForm, type DropdownOption } from "@/components/form/app-form";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Tooltip } from "@/components/interactive/Tooltip";
import { useFieldContext } from "@/components/form/form-context";
import {
  LOADING_OPTIONS,
  NOT_SELECTED,
  usePnMemberOptions,
} from "@/components/referrals/referralFormOptions";
import {
  GUARDIANS_CONTACTED,
  GUARDIANS_CONTACTED_LABELS,
  type GuardiansContacted,
} from "@/lib/constants/referralGuardiansContacted";
import {
  REFERRAL_SERVICE_CLASSES,
  REFERRAL_SERVICE_CLASS_LABELS,
  type ReferralServiceClass,
} from "@/lib/constants/referralServiceClasses";
import { PEDIATRIC_AGE_THRESHOLD } from "@/lib/constants/patients";
import { calculateAge } from "@/lib/utils/patient";
import { trpc } from "@/utils/trpc";
import { boothFormSchema } from "@/server/schemas/referrals";

export const GUARDIANS_NOT_APPLICABLE_TOOLTIP =
  "Not applicable as the patient is an adult.";

// Guardians contacted is the stored tri-state (or not yet recorded), so an
// untouched value is saved back exactly as it was.
const boothFormFieldsSchema = boothFormSchema.extend({
  guardiansContacted: z.enum(GUARDIANS_CONTACTED).nullable(),
});
type BoothFormInput = z.input<typeof boothFormFieldsSchema>;

/**
 * What to save for "guardians contacted". A value the user did not change is
 * kept (an adult's stored Yes stays Yes; a minor's stored NotApplicable stays
 * NotApplicable). Only an unrecorded value is filled in: NotApplicable for an
 * adult, No for a minor (an unticked box).
 */
export function guardiansContactedToSave(
  value: GuardiansContacted | null,
  isAdult: boolean,
): GuardiansContacted {
  return value ?? (isAdult ? "NotApplicable" : "No");
}

/** The tri-state as a checkbox: ticked is Yes; other stored values are named. */
function GuardiansContactedField({
  disabled,
  describedBy,
}: {
  disabled: boolean;
  describedBy?: string;
}) {
  const field = useFieldContext<GuardiansContacted | null>();
  const value = field.state.value;
  return (
    <div className="flex flex-col">
      <label
        className={cn(
          "inline-flex min-h-8 items-center gap-2.5 text-sm font-semibold touch:min-h-11",
          disabled
            ? "cursor-not-allowed text-muted-foreground"
            : "cursor-pointer",
        )}
      >
        <input
          type="checkbox"
          disabled={disabled}
          aria-describedby={describedBy}
          className="size-4 cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-50 touch:size-5"
          checked={value === "Yes"}
          onChange={(event) =>
            field.handleChange(event.target.checked ? "Yes" : "No")
          }
          onBlur={field.handleBlur}
        />
        Guardians contacted
      </label>
      {value === "NotApplicable" && !disabled ? (
        <p className="text-xs text-muted-foreground touch:text-sm">
          Saved as {GUARDIANS_CONTACTED_LABELS.NotApplicable}. Tick or untick to
          record Yes or No.
        </p>
      ) : null}
    </div>
  );
}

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
 * For adults (by age on the referral date), guardians contacted cannot be
 * changed and is saved as NotApplicable unless a value was already recorded
 * (see `guardiansContactedToSave`).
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
      void utils.referralRouter.getById.invalidate({ id: referral.id });
      toast.success("Referral booth details saved");
    },
    onError: () => toast.error("Failed to save referral booth details"),
  });

  const defaultValues: BoothFormInput = {
    referredToId: referral.referredToId ?? "",
    classOfService: referral.classOfService ?? "",
    memberInChargeId: referral.memberInChargeId ?? "",
    guardiansContacted: referral.guardiansContacted,
    descriptionOfService: referral.descriptionOfService ?? "",
    patientSummaryFromScreening: referral.patientSummaryFromScreening ?? "",
    remarksAtBooth: referral.remarksAtBooth ?? "",
  };

  const form = useAppForm({
    defaultValues,
    validators: { onChange: boothFormFieldsSchema },
    onSubmit: ({ value }) => {
      const data = boothFormFieldsSchema.parse(value);
      updateBooth.mutate({
        id: referral.id,
        ...data,
        guardiansContacted: guardiansContactedToSave(
          data.guardiansContacted,
          isAdult,
        ),
      });
    },
  });

  // Active partners, plus the saved one in case it has since been deactivated.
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
    <GuardiansContactedField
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
      className="flex flex-col gap-3"
      noValidate
    >
      <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
        <div>
          <form.AppField name="referredToId">
            {(field) => (
              <field.SelectField
                label="Clinic referred to"
                searchPlaceholder="Search partner clinics…"
                dropdownOptions={partnerOptions}
                placeholder="Select a clinic"
              />
            )}
          </form.AppField>
          {isPartnersError && (
            <p className="mt-1 text-sm text-destructive">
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

      <div className="flex flex-col gap-3">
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

      <div className="flex justify-end border-t border-border pt-3">
        <Button
          type="submit"
          disabled={updateBooth.isPending}
          className="max-sm:w-full"
        >
          {updateBooth.isPending ? (
            <Spinner aria-hidden />
          ) : (
            <Save aria-hidden />
          )}
          Save booth details
        </Button>
      </div>
    </form>
  );
}
