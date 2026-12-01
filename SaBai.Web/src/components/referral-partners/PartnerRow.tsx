import { useState } from "react";
import { FormProvider, useForm, SubmitHandler } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { zodResolver } from "@hookform/resolvers/zod";
import TableRow from "@/components/TableRow";
import TableCell from "@/components/TableCell";
import EditableCell from "@/components/interactive/EditableCell";
import { Button } from "@/components/interactive/Button/Button";
import {
  saBaiAPIEndpointsReferralPartnersDeleteDeleteEndpointMutationOptions,
  saBaiAPIEndpointsReferralPartnersListGetEndpointQueryKey,
  saBaiAPIEndpointsReferralPartnersUpdatePutEndpointMutationOptions,
} from "@sabai/sdk/hooks";
import { apiConfig } from "@/lib/api/config";
import { getApiErrorMessage } from "@/lib/api/errors";
import {
  editPartnerFormSchema,
  REMARKS_MAX_LENGTH,
} from "@/lib/validation/referralPartners";
import DeleteConfirmModal from "./DeleteConfirmModal";
import type { EditFormFields, ReferralPartner } from "./types";

export default function PartnerRow(partner: ReferralPartner) {
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const form = useForm<EditFormFields>({
    resolver: zodResolver(editPartnerFormSchema),
    values: {
      id: partner.id,
      name: partner.name,
      remarks: partner.remarks ?? "",
      isActive: partner.isActive,
    },
  });

  const queryClient = useQueryClient();
  const invalidateList = () =>
    queryClient.invalidateQueries({
      queryKey: saBaiAPIEndpointsReferralPartnersListGetEndpointQueryKey(),
    });

  const updateMutation = useMutation({
    ...saBaiAPIEndpointsReferralPartnersUpdatePutEndpointMutationOptions(
      apiConfig,
    ),
    onSuccess: () => {
      toast.success("Successfully updated!");
      invalidateList();
      setIsEditing(false);
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "An error has occurred."));
      console.error(err);
    },
  });

  function cancelEdit() {
    form.reset();
    setIsEditing(false);
  }

  const deleteMutation = useMutation({
    ...saBaiAPIEndpointsReferralPartnersDeleteDeleteEndpointMutationOptions(
      apiConfig,
    ),
    onSuccess: () => {
      toast.success("Successfully deleted.");
      invalidateList();
      setIsDeleting(false);
    },
    onError: (err) => {
      console.error(err);
      toast.error(
        getApiErrorMessage(err, "Unable to delete referral partner."),
      );
      setIsDeleting(false);
    },
  });

  const isSaving = updateMutation.isPending;

  const handleSubmit: SubmitHandler<EditFormFields> = async (data) => {
    const hasChanged =
      data.name !== partner.name ||
      data.remarks !== (partner.remarks ?? "") ||
      data.isActive !== partner.isActive;

    if (!hasChanged) {
      toast.error("No form field changed!");
      return;
    }

    updateMutation.mutate({
      path: { id: partner.id },
      body: {
        name: data.name,
        // blank remarks are stored as null, so an update can clear them
        remarks: data.remarks || null,
        isActive: data.isActive,
      },
    });
  };

  return (
    <TableRow>
      <FormProvider {...form}>
        <TableCell>
          <span className="text-sm font-medium text-slate-900">
            <EditableCell
              isEditing={isEditing}
              name="name"
              type="text"
              value={partner.name}
            />
          </span>
        </TableCell>
        <TableCell className="whitespace-normal! wrap-anywhere min-w-48">
          <span className="text-sm font-medium text-slate-900">
            <EditableCell
              isEditing={isEditing}
              name="remarks"
              type="text"
              value={partner.remarks ?? ""}
              maxLength={REMARKS_MAX_LENGTH}
              multiline
            />
          </span>
        </TableCell>
        <TableCell>
          {isEditing ? (
            <input
              type="checkbox"
              aria-label={`${partner.name} is active`}
              className="h-4 w-4 accent-blue-500 cursor-pointer"
              {...form.register("isActive")}
            />
          ) : (
            <input
              type="checkbox"
              aria-label={`${partner.name} is active`}
              aria-readonly
              checked={partner.isActive}
              disabled
              readOnly
              className="h-4 w-4 accent-blue-500"
            />
          )}
        </TableCell>
        <TableCell>
          <div className="flex gap-2">
            {isEditing ? (
              <>
                <Button
                  colour="emerald"
                  disabled={isSaving}
                  onClick={() => form.handleSubmit(handleSubmit)()}
                  title={isSaving ? "Saving..." : "Save"}
                />
                <Button colour="red" onClick={cancelEdit} title="Cancel" />
              </>
            ) : (
              <>
                <Button
                  colour="emerald"
                  onClick={() => setIsEditing(true)}
                  title="Edit"
                />
                <Button
                  colour="red"
                  onClick={() => setIsDeleting(true)}
                  title="Delete"
                />
              </>
            )}

            {isDeleting && (
              <DeleteConfirmModal
                partner={partner}
                isDeleting={deleteMutation.isPending}
                onCancel={() => setIsDeleting(false)}
                onConfirm={() =>
                  deleteMutation.mutate({ path: { id: partner.id } })
                }
              />
            )}
          </div>
        </TableCell>
      </FormProvider>
    </TableRow>
  );
}
