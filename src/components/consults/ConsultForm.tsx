import { useImperativeHandle, useMemo, useState } from "react";
import { useSelector } from "@tanstack/react-form";
import toast from "react-hot-toast";
import { Plus, Trash2 } from "lucide-react";
import { cn } from "cn";
import { trpc, type RouterOutput } from "@/utils/trpc";
import { AppPanel } from "@/components/app/AppPanel";
import { Button } from "@/components/ui/button";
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
import { RequiredMark, fieldLabelClassName } from "@/components/form/fields";
import { consultFormSchema } from "@/lib/validation/consults";
import { DIAGNOSIS_CATEGORY_OPTIONS } from "@/lib/constants/consults";
import { REFERRAL_CATEGORY_OPTIONS } from "@/lib/constants/referralCategories";
import {
  toConsultFormValues,
  toCreateConsultInput,
  toUpdateConsultInput,
} from "@/lib/mappers/consult.mapper";
import type { DraftStatus } from "@/lib/machines/consultEditor";
import { sameFormValue } from "@/lib/machines/stationRecord";
import OrderModal from "./OrderModal";
import { BLANK_CONSULT, ConsultFormValues } from "@/types/consults";
import type { ConsultWithDiagnoses } from "@/types/consults";
import { TEXT_MAX_LENGTH } from "@/lib/validation/text";

/** A new consult, or a saved one being edited (orders and referral locked). */
export type ConsultFormMode =
  | { kind: "new" }
  | {
      kind: "edit";
      consult: ConsultWithDiagnoses;
      /** The edit was saved or cancelled: go back to a new consult. */
      onDone: () => void;
    };

/** Lets the page ask whether leaving the form would lose work. */
export interface ConsultFormHandle {
  draftStatus: () => DraftStatus;
}

type ConsultFormProps = {
  visitId: number;
  drugAllergy: string;
  mode?: ConsultFormMode;
  ref?: React.Ref<ConsultFormHandle>;
};

type SavedConsult =
  | RouterOutput["consultsRouter"]["create"]
  | RouterOutput["consultsRouter"]["update"];

const NEW_CONSULT: ConsultFormMode = { kind: "new" };

const toFormValues = (consult: ConsultWithDiagnoses | null) =>
  consult ? toConsultFormValues(consult) : BLANK_CONSULT;

/**
 * The doctor's consult form. Render with a `key` per visit and mode, so
 * switching starts a fresh form; the page asks `draftStatus` (via `ref`)
 * before switching. While saving, the fields are locked: after a save the
 * form leaves this consult (blank for the next one, or back from editing),
 * so anything typed meanwhile would be lost.
 */
export function ConsultForm({
  visitId,
  drugAllergy,
  mode = NEW_CONSULT,
  ref,
}: ConsultFormProps) {
  const editingConsult = mode.kind === "edit" ? mode.consult : null;
  const isEditing = editingConsult !== null;
  const utils = trpc.useUtils();

  const station = useStationRecord<
    ConsultWithDiagnoses,
    ConsultFormValues,
    SavedConsult
  >({
    loaded: editingConsult,
    toFormValues,
    // After creating, the form is a blank new consult again.
    toRecord: () => editingConsult,
    onSaved: (saved, submitted) => {
      // Runs from the mutation hook, so it still runs if the form unmounted.
      void utils.consultsRouter.getByVisitId.invalidate({ visitId });
      if (mode.kind === "edit") {
        toast.success("Consult updated successfully!");
        mode.onDone();
        return;
      }
      onCreated(saved as RouterOutput["consultsRouter"]["create"], submitted);
    },
    errorMessage: isEditing
      ? "Failed to update consult."
      : "Failed to save consult.",
    errorMessages: isEditing
      ? {
          FORBIDDEN:
            "This consult can no longer be edited: only its doctor can, within 24 hours.",
          NOT_FOUND: "This consult no longer exists.",
        }
      : undefined,
  });

  function onCreated(
    consult: RouterOutput["consultsRouter"]["create"],
    data: ConsultFormValues,
  ) {
    if (data.referredFor !== "Not Referred") {
      toast.success("Referral submitted!");
    }

    // Placing an order reserves and splits medication_stock rows.
    if (data.orders.length > 0) {
      void utils.medicationStockRouter.invalidate();
    }

    const unfilled = (consult.failedOrders ?? []).map(
      ({ index, message }) =>
        `${data.orders[index]?.activeIngredientName ?? "Medication"} (${message})`,
    );
    if (unfilled.length > 0) {
      toast.error(
        `Consult saved, but ${unfilled.length} order(s) could not be filled: ${unfilled.join(", ")}. Please re-order from the pharmacy.`,
        { duration: 10000 },
      );
    } else {
      toast.success("Consult has been saved successfully!");
    }
  }

  const createConsult = trpc.consultsRouter.create.useMutation(
    station.mutationOptions,
  );
  const updateConsult = trpc.consultsRouter.update.useMutation(
    station.mutationOptions,
  );

  const defaultValues = useMemo(
    () => toFormValues(editingConsult),
    [editingConsult],
  );
  const form = useAppForm({
    defaultValues,
    validators: { onChange: consultFormSchema },
    onSubmit: ({ value, formApi }) =>
      station.submit({
        form: formApi,
        values: value,
        baseline: defaultValues,
        save: () => {
          // Orders and referrals are not editable.
          if (editingConsult) {
            updateConsult.mutate(
              toUpdateConsultInput(value, editingConsult.id),
            );
          } else {
            createConsult.mutate(toCreateConsultInput(value, visitId));
          }
        },
      }),
    onSubmitInvalid: () =>
      toast.error("Please fill in all required fields before saving."),
  });

  useImperativeHandle(ref, () => ({
    draftStatus: () =>
      station.isSaving()
        ? "saving"
        : sameFormValue(form.state.values, defaultValues)
          ? "clean"
          : "dirty",
  }));

  const referredFor = useSelector(
    form.store,
    (state) => state.values.referredFor,
  );
  const showReferralNotes = referredFor !== "Not Referred";
  const stagedOrders = useSelector(form.store, (state) => state.values.orders);
  const isDirty = useFormChanged(form, defaultValues);

  const [orderModalIsOpen, setOrderModalIsOpen] = useState(false);

  return (
    <>
      {orderModalIsOpen && (
        <OrderModal
          onClose={() => setOrderModalIsOpen(false)}
          onSave={(order) => form.pushFieldValue("orders", order)}
          stagedOrders={stagedOrders}
          drugAllergy={drugAllergy}
        />
      )}
      <KeyboardForm
        onSubmit={form.handleSubmit}
        busy={station.saving}
        aria-label={isEditing ? "Edit consult" : "Doctor's consult form"}
        className="min-w-0"
      >
        <AppPanel
          title={isEditing ? "Edit Consult" : "Doctor's Consult Form"}
          description={
            isEditing ? "Orders and referrals can't be changed." : undefined
          }
          className={isEditing ? "border-primary" : undefined}
        >
          <fieldset
            disabled={station.saving}
            className="flex min-w-0 flex-col gap-3"
          >
            <form.AppField name="pastMedicalHistory">
              {(field) => (
                <field.TextareaField
                  label="Past Medical History"
                  rows={3}
                  placeholder="Type the patient's past medical history here..."
                />
              )}
            </form.AppField>
            <form.AppField name="consultation">
              {(field) => (
                <field.TextareaField
                  label="Consultation"
                  rows={8}
                  placeholder="Type your consultation here..."
                />
              )}
            </form.AppField>

            <fieldset className="flex min-w-0 flex-col gap-2">
              <legend className={cn(fieldLabelClassName, "mb-1")}>
                Diagnoses
                <RequiredMark isRequired />
              </legend>
              <form.Field name="diagnoses" mode="array">
                {(diagnoses) => (
                  <>
                    {diagnoses.state.value.map((_, index) => (
                      <div
                        key={index}
                        className="flex flex-col gap-2 border border-border bg-stripe p-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-muted-foreground touch:text-sm">
                            Diagnosis {index + 1}
                          </p>
                          {diagnoses.state.value.length > 1 && (
                            <RemoveButton
                              label={`Remove diagnosis ${index + 1}`}
                              onClick={() => diagnoses.removeValue(index)}
                            />
                          )}
                        </div>
                        <div className="grid grid-cols-1 items-start gap-2 sm:grid-cols-[14rem_minmax(0,1fr)]">
                          <form.AppField name={`diagnoses[${index}].category`}>
                            {(field) => (
                              <field.SelectField
                                label="Category"
                                searchPlaceholder="Search categories…"
                                dropdownOptions={DIAGNOSIS_CATEGORY_OPTIONS}
                                isRequired
                                placeholder="Choose a category"
                              />
                            )}
                          </form.AppField>
                          <form.AppField name={`diagnoses[${index}].details`}>
                            {(field) => (
                              <field.TextareaField
                                label="Details"
                                isRequired
                                rows={2}
                                placeholder="Describe the diagnosis..."
                              />
                            )}
                          </form.AppField>
                        </div>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      className="self-start max-sm:w-full"
                      onClick={() =>
                        diagnoses.pushValue({ details: "", category: "" })
                      }
                    >
                      <Plus aria-hidden="true" />
                      Add Diagnosis
                    </Button>
                  </>
                )}
              </form.Field>
            </fieldset>

            <form.AppField name="treatmentPlan">
              {(field) => (
                <field.TextareaField
                  label="Plan"
                  rows={3}
                  placeholder="Type your plan here..."
                />
              )}
            </form.AppField>

            {!isEditing && (
              <fieldset className="flex min-w-0 flex-col gap-2">
                <legend className={cn(fieldLabelClassName, "mb-1")}>
                  Medication orders
                </legend>
                <form.Field name="orders" mode="array">
                  {(orders) =>
                    orders.state.value.length > 0 && (
                      <ul className="flex flex-col border border-border">
                        {orders.state.value.map((order, index) => (
                          <li
                            key={index}
                            className="flex items-start justify-between gap-3 border-b border-border px-2 py-1.5 last:border-b-0 odd:bg-card even:bg-stripe"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold break-words">
                                {order.activeIngredientName}{" "}
                                <span className="font-normal text-muted-foreground tabular-nums">
                                  Qty {order.quantity}
                                </span>
                              </p>
                              <p className="text-xs break-words text-muted-foreground touch:text-sm">
                                {order.dosageInstructions}
                              </p>
                            </div>
                            <RemoveButton
                              label={`Remove order ${order.activeIngredientName}`}
                              onClick={() => orders.removeValue(index)}
                            />
                          </li>
                        ))}
                      </ul>
                    )
                  }
                </form.Field>
                <Button
                  type="button"
                  variant="outline"
                  className="self-start max-sm:w-full"
                  onClick={() => setOrderModalIsOpen(true)}
                >
                  <Plus aria-hidden="true" />
                  Add Order
                </Button>
              </fieldset>
            )}

            {!isEditing && (
              <fieldset className="flex min-w-0 flex-col gap-2">
                <legend className={cn(fieldLabelClassName, "mb-1")}>
                  Referral
                </legend>
                <div className="grid grid-cols-1 items-start gap-2 sm:grid-cols-[14rem_minmax(0,1fr)]">
                  <form.AppField name="referredFor">
                    {(field) => (
                      <field.SelectField
                        label="Referred for"
                        searchPlaceholder="Search referral reasons…"
                        dropdownOptions={REFERRAL_CATEGORY_OPTIONS}
                        placeholder="Not Referred"
                      />
                    )}
                  </form.AppField>
                  {showReferralNotes && (
                    <>
                      <form.AppField name="referralSummary">
                        {(field) => (
                          <field.TextField
                            label="Referral Summary"
                            type="text"
                            maxLength={TEXT_MAX_LENGTH}
                            placeholder="e.g. Chest X-ray"
                          />
                        )}
                      </form.AppField>
                      <form.AppField name="referralNotes">
                        {(field) => (
                          <field.TextareaField
                            label="Referral Notes"
                            rows={2}
                            placeholder="Type your referral notes here..."
                          />
                        )}
                      </form.AppField>
                    </>
                  )}
                </div>
              </fieldset>
            )}

            <form.AppField name="remarks">
              {(field) => (
                <field.TextareaField
                  label="Remarks"
                  rows={2}
                  placeholder="Type your remarks here..."
                />
              )}
            </form.AppField>
          </fieldset>
        </AppPanel>

        <SaveBar dirty={isDirty} status={station.status}>
          {mode.kind === "edit" && (
            <Button
              type="button"
              variant="outline"
              disabled={station.saving}
              onClick={mode.onDone}
            >
              Cancel
            </Button>
          )}
          <SaveButton
            label={isEditing ? "Save Changes" : "Save Consult"}
            saving={station.saving}
          />
        </SaveBar>
      </KeyboardForm>
    </>
  );
}

function RemoveButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={onClick}
      aria-label={label}
      className="shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
    >
      <Trash2 aria-hidden="true" />
      Remove
    </Button>
  );
}
