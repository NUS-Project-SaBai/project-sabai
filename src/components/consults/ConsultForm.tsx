import { useState } from "react";
import { useSelector } from "@tanstack/react-form";
import toast from "react-hot-toast";
import { HiOutlineTrash } from "react-icons/hi2";
import { trpc } from "@/utils/trpc";
import { useAppForm } from "@/components/form/app-form";
import { consultFormSchema } from "@/lib/validation/consults";
import { TEXT_MAX_LENGTH } from "@/lib/validation/text";
import { Button } from "@/components/interactive/Button/Button";
import { IsRequiredStar } from "@/components/IsRequiredStar";
import { DIAGNOSIS_CATEGORY_OPTIONS } from "@/lib/constants/consults";
import { REFERRAL_CATEGORY_OPTIONS } from "@/lib/constants/referralCategories";
import {
  toCreateConsultInput,
  toUpdateConsultInput,
} from "@/lib/mappers/consult.mapper";
import OrderModal from "./OrderModal";
import { BLANK_CONSULT, ConsultFormValues } from "@/types/consults";
import type { ConsultWithDiagnoses } from "@/types/consults";

type ConsultFormProps = {
  visitId: number;
  drugAllergy: string;
  defaultValues?: ConsultFormValues;
  editingConsult?: ConsultWithDiagnoses | null;
  onCancelEdit?: () => void;
};

/**
 * The consultation form for a single visit.
 *
 * @param visitId - The visit this consult belongs to.
 * @param drugAllergy - The patient's drug allergies, shown when ordering medication.
 * @param editingConsult - When set, the form edits this consult instead of creating one.
 * @param onCancelEdit - Called when editing is cancelled or the update succeeds.
 */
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

  const [orderModalIsOpen, setOrderModalIsOpen] = useState<boolean>(false);

  const utils = trpc.useUtils();
  const createConsult = trpc.consultsRouter.create.useMutation();
  const updateConsult = trpc.consultsRouter.update.useMutation();
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const onSubmit = (data: ConsultFormValues) => {
    // Editing only updates the consult and its diagnoses; orders and referrals
    // are not editable here.
    if (isEditing && editingConsult) {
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
        // Placing an order reserves and splits medication_stock rows, so invalidate the stock page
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
      <form
        onSubmit={(e) => {
          e.preventDefault();
          form.handleSubmit();
        }}
        className="space-y-8"
      >
        <h2 className="text-lg font-semibold text-slate-900">
          {isEditing ? "Edit Consult" : "Doctor's Consult Form"}
        </h2>

        {/* History & Consultation */}
        <section className="space-y-4">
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
        </section>

        {/* Diagnoses */}
        <section className="space-y-4">
          <div className="flex items-center gap-1">
            <h3 className="text-sm font-semibold text-slate-700">Diagnoses</h3>
            <IsRequiredStar isRequired />
          </div>

          <form.Field name="diagnoses" mode="array">
            {(diagnoses) => (
              <>
                <Button
                  type="button"
                  title="Add Diagnosis"
                  colour="emerald"
                  variant="filled"
                  onClick={() =>
                    diagnoses.pushValue({ details: "", category: "" })
                  }
                  className="w-full"
                />

                {diagnoses.state.value.map((_, index) => (
                  <div
                    key={index}
                    className="space-y-4 rounded-lg border border-slate-200 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-slate-600">
                        Diagnosis {index + 1}
                      </p>
                      {diagnoses.state.value.length > 1 && (
                        <button
                          type="button"
                          onClick={() => diagnoses.removeValue(index)}
                          title="Remove diagnosis"
                          className="inline-flex items-center gap-1 rounded p-1 text-sm text-red-600 transition hover:bg-red-50"
                        >
                          <HiOutlineTrash className="h-4 w-4" />
                          Remove
                        </button>
                      )}
                    </div>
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
                ))}
              </>
            )}
          </form.Field>
        </section>

        {/* Plan & Remarks */}
        <section className="space-y-4">
          <form.AppField name="treatmentPlan">
            {(field) => (
              <field.TextareaField
                label="Plan"
                rows={3}
                placeholder="Type your plan here..."
              />
            )}
          </form.AppField>
          <form.AppField name="remarks">
            {(field) => (
              <field.TextareaField
                label="Remarks"
                rows={2}
                placeholder="Type your remarks here..."
              />
            )}
          </form.AppField>
        </section>

        {/* Orders */}
        {!isEditing && (
          <section className="space-y-4">
            <div className="flex items-center gap-1">
              <h3 className="text-sm font-semibold text-slate-700">Orders</h3>
            </div>

            <a
              href="https://docs.google.com/spreadsheets/d/1QHbI5tw2V5VpFIkWcP5I2NOmz6mrcm3Ugtv2IQVDlRM/edit?gid=930643437#gid=930643437"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-sm text-indigo-600 underline"
            >
              Current Drug Stock by Class (Google Sheets)
            </a>

            <Button
              title="Add Order"
              colour="emerald"
              variant="filled"
              onClick={() => setOrderModalIsOpen(true)}
              className="w-full"
            />

            <form.Field name="orders" mode="array">
              {(orders) => (
                <>
                  {orders.state.value.map((order, index) => (
                    <div
                      key={index}
                      className="flex items-start justify-between gap-4 rounded-lg border border-slate-200 p-4"
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-slate-700">
                          {order.activeIngredientName}
                        </p>
                        <p className="text-sm text-slate-600">
                          Quantity: {order.quantity}
                        </p>
                        <p className="text-sm text-slate-600">
                          {order.dosageInstructions}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => orders.removeValue(index)}
                        title="Remove order"
                        className="inline-flex items-center gap-1 rounded p-1 text-sm text-red-600 transition hover:bg-red-50"
                      >
                        <HiOutlineTrash className="h-4 w-4" />
                        Remove
                      </button>
                    </div>
                  ))}
                </>
              )}
            </form.Field>
          </section>
        )}

        {/* Referral */}
        {!isEditing && (
          <section className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-700">Referral</h3>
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
                      rows={3}
                      placeholder="Type your referral notes here..."
                    />
                  )}
                </form.AppField>
              </>
            )}
          </section>
        )}

        {/* Actions */}
        <div className="flex flex-col gap-4 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-end">
          {isEditing && (
            <div className="w-full sm:w-44">
              <Button
                type="button"
                title="Cancel"
                colour="white"
                variant="outline"
                onClick={handleCancel}
              />
            </div>
          )}
          <div className="w-full sm:w-44">
            <Button
              type="submit"
              title={isEditing ? "Save Changes" : "Save Consult"}
              colour="emerald"
              variant="filled"
              loading={isSaving || updateConsult.isPending}
            />
          </div>
        </div>
      </form>
    </>
  );
}
