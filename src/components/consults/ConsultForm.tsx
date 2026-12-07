import { useState } from "react";
import { useSelector } from "@tanstack/react-form";
import toast from "react-hot-toast";
import { Plus, Trash2 } from "lucide-react";
import { cn } from "cn";
import { trpc } from "@/utils/trpc";
import { AppPanel } from "@/components/app/AppPanel";
import { Button } from "@/components/ui/button";
import {
  KeyboardForm,
  SaveBar,
  SaveButton,
  useAppForm,
} from "@/components/form/app-form";
import { RequiredMark, fieldLabelClassName } from "@/components/form/fields";
import { consultFormSchema } from "@/lib/validation/consults";
import { DIAGNOSIS_CATEGORY_OPTIONS } from "@/lib/constants/consults";
import { REFERRAL_CATEGORY_OPTIONS } from "@/lib/constants/referralCategories";
import {
  toCreateConsultInput,
  toUpdateConsultInput,
} from "@/lib/mappers/consult.mapper";
import OrderModal from "./OrderModal";
import { BLANK_CONSULT, ConsultFormValues } from "@/types/consults";
import type { ConsultWithDiagnoses } from "@/types/consults";
import { TEXT_MAX_LENGTH } from "@/lib/validation/text";

type ConsultFormProps = {
  visitId: number;
  drugAllergy: string;
  defaultValues?: ConsultFormValues;
  /** When set, the form updates this consult instead of creating one. */
  editingConsult?: ConsultWithDiagnoses | null;
  /** Called when editing is cancelled or the update succeeds. */
  onCancelEdit?: () => void;
};

export function ConsultForm({
  visitId,
  drugAllergy,
  defaultValues = BLANK_CONSULT,
  editingConsult,
  onCancelEdit,
}: ConsultFormProps) {
  const isEditing = !!editingConsult;

  const form = useAppForm({
    defaultValues,
    validators: { onChange: consultFormSchema },
    onSubmit: ({ value }) => onSubmit(value),
    onSubmitInvalid: () =>
      toast.error("Please fill in all required fields before saving."),
  });

  const referredFor = useSelector(
    form.store,
    (state) => state.values.referredFor,
  );
  const showReferralNotes = referredFor !== "Not Referred";
  const stagedOrders = useSelector(form.store, (state) => state.values.orders);
  const isDirty = useSelector(form.store, (state) => state.isDirty);

  const [orderModalIsOpen, setOrderModalIsOpen] = useState(false);

  const utils = trpc.useUtils();
  const createConsult = trpc.consultsRouter.create.useMutation();
  const updateConsult = trpc.consultsRouter.update.useMutation();
  const [isSaving, setIsSaving] = useState(false);

  const onSubmit = (data: ConsultFormValues) => {
    // Orders and referrals are not editable.
    if (editingConsult) {
      updateConsult.mutate(toUpdateConsultInput(data, editingConsult.id), {
        onSuccess: () => {
          utils.consultsRouter.getByVisitId.invalidate({ visitId });
          toast.success("Consult updated successfully!");
          onCancelEdit?.();
        },
        onError: (err) =>
          toast.error(err.message ?? "Failed to update consult."),
      });
      return;
    }

    setIsSaving(true);

    createConsult.mutate(toCreateConsultInput(data, visitId), {
      onSuccess: (consult) => {
        if (data.referredFor !== "Not Referred") {
          utils.referralRouter.list.invalidate();
          toast.success("Referral submitted!");
        }

        const unfilled = (consult.failedOrders ?? []).map(
          ({ index, message }) =>
            `${data.orders[index]?.activeIngredientName ?? "Medication"} (${message})`,
        );

        utils.consultsRouter.getByVisitId.invalidate({ visitId });
        // Placing an order reserves and splits medication_stock rows.
        if (data.orders.length > 0) {
          utils.medicationStockRouter.invalidate();
        }

        if (unfilled.length > 0) {
          toast.error(
            `Consult saved, but ${unfilled.length} order(s) could not be filled: ${unfilled.join(", ")}. Please re-order from the pharmacy.`,
            { duration: 10000 },
          );
        } else {
          toast.success("Consult has been saved successfully!");
        }

        form.reset(BLANK_CONSULT);
        setIsSaving(false);
      },
      onError: () => {
        setIsSaving(false);
        toast.error("Failed to save consult.");
      },
    });
  };

  const handleCancel = () => {
    form.reset(BLANK_CONSULT);
    onCancelEdit?.();
  };

  return (
    <>
      {orderModalIsOpen && (
        <OrderModal
          setOrderModalIsOpen={setOrderModalIsOpen}
          onSave={(order) => form.pushFieldValue("orders", order)}
          stagedOrders={stagedOrders}
          drugAllergy={drugAllergy}
        />
      )}
      <KeyboardForm
        onSubmit={form.handleSubmit}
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
          <div className="flex flex-col gap-3">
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
          </div>
        </AppPanel>

        <SaveBar dirty={isDirty}>
          {isEditing && (
            <Button type="button" variant="outline" onClick={handleCancel}>
              Cancel
            </Button>
          )}
          <SaveButton
            label={isEditing ? "Save Changes" : "Save Consult"}
            saving={isSaving || updateConsult.isPending}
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
