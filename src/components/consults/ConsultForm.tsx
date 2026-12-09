import { useEffect, useState } from "react";
import { FormProvider, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import { HiOutlineTrash } from "react-icons/hi2";
import { trpc } from "@/utils/trpc";
import { consultFormSchema } from "@/lib/validation/consults";
import { TEXT_MAX_LENGTH } from "@/lib/validation/text";
import { RHFInput } from "@/components/interactive/RHF/RHFInput";
import { RHFTextArea } from "@/components/interactive/RHF/RHFTextArea";
import { RHFDropdown } from "@/components/interactive/RHF/RHFDropdown";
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
  const draftKey = `consult-draft:v1:${visitId}`;

  const methods = useForm<ConsultFormValues>({
    resolver: zodResolver(consultFormSchema),
    defaultValues,
  });
  const { control, handleSubmit, watch, reset, subscribe } = methods;

  const referredFor = watch("referredFor");
  const showReferralFields = referredFor !== "Not Referred";

  const {
    fields: diagnosisFields,
    append: appendDiagnosis,
    remove: removeDiagnosis,
  } = useFieldArray({
    control,
    name: "diagnoses",
  });

  const {
    fields: orderFields,
    append: appendOrder,
    remove: removeOrder,
  } = useFieldArray({
    control,
    name: "orders",
  });

  useEffect(() => {
    if (isEditing) return;

    const draft = localStorage.getItem(draftKey);
    if (draft !== null) reset(JSON.parse(draft));
    const blankDraft = JSON.stringify(BLANK_CONSULT);

    // Write immediately so navigating away cannot lose the last keystrokes.
    return subscribe({
      formState: { values: true },
      callback: ({ values }) => {
        const serialized = JSON.stringify(values);
        // Field arrays emit again after reset; keep a cleared draft cleared.
        if (serialized === blankDraft) localStorage.removeItem(draftKey);
        else localStorage.setItem(draftKey, serialized);
      },
    });
  }, [draftKey, isEditing, reset, subscribe]);

  const [orderModalIsOpen, setOrderModalIsOpen] = useState<boolean>(false);

  const utils = trpc.useUtils();
  const createConsult = trpc.consultsRouter.create.useMutation();
  const updateConsult = trpc.consultsRouter.update.useMutation();
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const onInvalid = () =>
    toast.error("Please fill in all required fields before saving.");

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

        methods.reset(BLANK_CONSULT);
        localStorage.removeItem(draftKey);
        setIsSaving(false);
      },
      onError: () => {
        setIsSaving(false);
        toast.error("Failed to save consult.");
      },
    });
  };

  const handleCancel = () => {
    reset(BLANK_CONSULT);
    onCancelEdit?.();
  };

  return (
    <FormProvider {...methods}>
      {orderModalIsOpen && (
        <OrderModal
          setOrderModalIsOpen={setOrderModalIsOpen}
          onSave={appendOrder}
          stagedOrders={orderFields}
          drugAllergy={drugAllergy}
        />
      )}
      <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-8">
        <h2 className="text-lg font-semibold text-slate-900">
          {isEditing ? "Edit Consult" : "Doctor's Consult Form"}
        </h2>

        {/* History & Consultation */}
        <section className="space-y-4">
          <RHFTextArea
            name="pastMedicalHistory"
            label="Past Medical History"
            rows={3}
            placeholder="Type the patient's past medical history here..."
          />
          <RHFTextArea
            name="consultation"
            label="Consultation"
            rows={4}
            placeholder="Type your consultation here..."
          />
        </section>

        {/* Diagnoses */}
        <section className="space-y-4">
          <div className="flex items-center gap-1">
            <h3 className="text-sm font-semibold text-slate-700">Diagnoses</h3>
            <IsRequiredStar isRequired />
          </div>

          <Button
            type="button"
            title="Add Diagnosis"
            colour="emerald"
            variant="filled"
            onClick={() => appendDiagnosis({ details: "", category: "" })}
            className="w-full"
          />

          {diagnosisFields.map((field, index) => (
            <div
              key={field.id}
              className="space-y-4 rounded-lg border border-slate-200 p-4"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-600">
                  Diagnosis {index + 1}
                </p>
                {diagnosisFields.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeDiagnosis(index)}
                    title="Remove diagnosis"
                    className="inline-flex items-center gap-1 rounded p-1 text-sm text-red-600 transition hover:bg-red-50"
                  >
                    <HiOutlineTrash className="h-4 w-4" />
                    Remove
                  </button>
                )}
              </div>
              <RHFDropdown
                name={`diagnoses.${index}.category`}
                label="Category"
                dropdownOptions={DIAGNOSIS_CATEGORY_OPTIONS}
                isRequired
                placeholder="Choose a category"
              />
              <RHFTextArea
                name={`diagnoses.${index}.details`}
                label="Details"
                isRequired
                rows={2}
                placeholder="Describe the diagnosis..."
              />
            </div>
          ))}
        </section>

        {/* Plan & Remarks */}
        <section className="space-y-4">
          <RHFTextArea
            name="treatmentPlan"
            label="Plan"
            rows={3}
            placeholder="Type your plan here..."
          />
          <RHFTextArea
            name="remarks"
            label="Remarks"
            rows={2}
            placeholder="Type your remarks here..."
          />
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

            {orderFields.map((field, index) => (
              <div
                key={field.id}
                className="flex items-start justify-between gap-4 rounded-lg border border-slate-200 p-4"
              >
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-700">
                    {field.activeIngredientName}
                  </p>
                  <p className="text-sm text-slate-600">
                    Quantity: {field.quantity}
                  </p>
                  <p className="text-sm text-slate-600">
                    {field.dosageInstructions}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeOrder(index)}
                  title="Remove order"
                  className="inline-flex items-center gap-1 rounded p-1 text-sm text-red-600 transition hover:bg-red-50"
                >
                  <HiOutlineTrash className="h-4 w-4" />
                  Remove
                </button>
              </div>
            ))}
          </section>
        )}

        {/* Referral */}
        {!isEditing && (
          <section className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-700">Referral</h3>
            <RHFDropdown
              name="referredFor"
              label="Referred for"
              dropdownOptions={REFERRAL_CATEGORY_OPTIONS}
              placeholder="Not Referred"
            />
            {showReferralFields && (
              <>
                <RHFInput
                  name="referralSummary"
                  label="Referral Summary"
                  type="text"
                  maxLength={TEXT_MAX_LENGTH}
                  placeholder="e.g. Chest X-ray"
                />
                <RHFTextArea
                  name="referralNotes"
                  label="Referral Notes"
                  rows={3}
                  placeholder="Type your referral notes here..."
                />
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
                colour="red"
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
    </FormProvider>
  );
}
