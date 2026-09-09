import { useEffect, useState } from "react";
import { FormProvider, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import { HiOutlineTrash } from "react-icons/hi2";
import { trpc } from "@/utils/trpc";
import { consultFormSchema } from "@/server/schemas/consults";
import { RHFTextArea } from "@/components/interactive/RHF/RHFTextArea";
import { RHFDropdown } from "@/components/interactive/RHF/RHFDropdown";
import { Button } from "@/components/interactive/Button/Button";
import { IsRequiredStar } from "@/components/IsRequiredStar";
import {
  DIAGNOSIS_CATEGORY_OPTIONS,
  DiagnosisCategory,
} from "@/lib/constants/consults";
import { REFERRAL_CATEGORY_OPTIONS } from "@/lib/constants/referralCategories";
import OrderModal from "./OrderModal";
import {
  BLANK_CONSULT,
  ConsultFormValues,
  ConsultWithDiagnoses,
} from "@/types/consults";

function toFormValues(consult: ConsultWithDiagnoses): ConsultFormValues {
  return {
    pastMedicalHistory: consult.pastMedicalHistory ?? "",
    consultation: consult.consultation ?? "",
    treatmentPlan: consult.treatmentPlan ?? "",
    remarks: consult.remarks ?? "",
    diagnoses:
      consult.diagnoses.length > 0
        ? consult.diagnoses.map((d) => ({
            details: d.details,
            category: d.category ?? "",
          }))
        : [{ details: "", category: "" }],
    referredFor: "Not Referred",
    referralNotes: "",
    orders: [],
  };
}

type ConsultFormProps = {
  visitId: number;
  drugAllergy: string;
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
  editingConsult,
  onCancelEdit,
}: ConsultFormProps) {
  const isEditing = !!editingConsult;

  const methods = useForm<ConsultFormValues>({
    resolver: zodResolver(consultFormSchema),
    defaultValues: editingConsult
      ? toFormValues(editingConsult)
      : BLANK_CONSULT,
  });
  const { control, handleSubmit, watch, reset } = methods;

  useEffect(() => {
    reset(editingConsult ? toFormValues(editingConsult) : BLANK_CONSULT);
  }, [editingConsult, reset]);

  const referredFor = watch("referredFor");
  const showReferralNotes = referredFor !== "Not Referred";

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

  const [orderModalIsOpen, setOrderModalIsOpen] = useState<boolean>(false);

  const utils = trpc.useUtils();
  const createConsult = trpc.consultsRouter.create.useMutation();
  const updateConsult = trpc.consultsRouter.update.useMutation();
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const onInvalid = () =>
    toast.error("Please fill in all required fields before saving.");

  const onSubmit = async (data: ConsultFormValues) => {
    // Trimming and required-field checks are handled by consultFormSchema.
    const shared = {
      pastMedicalHistory: data.pastMedicalHistory || undefined,
      consultation: data.consultation || undefined,
      treatmentPlan: data.treatmentPlan || undefined,
      remarks: data.remarks || undefined,
      diagnoses: data.diagnoses.map((d) => ({
        details: d.details,
        category: d.category as DiagnosisCategory,
      })),
    };

    // Editing only updates the consult and its diagnoses; orders and referrals
    // are not editable here.
    if (isEditing && editingConsult) {
      updateConsult.mutate(
        { id: editingConsult.id, ...shared },
        {
          onSuccess: () => {
            utils.consultsRouter.getByVisitId.invalidate({ visitId });
            toast.success("Consult updated successfully!");
            onCancelEdit?.();
          },
          onError: (err) =>
            toast.error(err.message ?? "Failed to update consult."),
        },
      );
      return;
    }

    setIsSaving(true);

    let consult: Awaited<ReturnType<typeof createConsult.mutateAsync>>;
    try {
      consult = await createConsult.mutateAsync({
        visitId,
        ...shared,
        referral:
          data.referredFor === "Not Referred"
            ? undefined
            : {
                referredFor: data.referredFor,
                referralNotes: data.referralNotes?.trim() || undefined,
              },
        orders: data.orders.map((order) => ({
          activeIngredientId: Number(order.activeIngredientId),
          quantity: order.quantity,
          dosageInstructions: order.dosageInstructions.trim(),
        })),
      });
    } catch {
      setIsSaving(false);
      toast.error("Failed to save consult.");
      return;
    }

    if (data.referredFor !== "Not Referred") {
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
    setIsSaving(false);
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
            {showReferralNotes && (
              <RHFTextArea
                name="referralNotes"
                label="Referral Notes"
                rows={3}
                placeholder="Type your referral notes here..."
              />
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
