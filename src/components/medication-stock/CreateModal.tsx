import { trpc } from "@/utils/trpc";
import toast from "react-hot-toast";
import { useForm, FormProvider, SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Modal from "@/components/interactive/Modal";
import { RHFInput } from "@/components/interactive/RHF/RHFInput";
import { RHFDropdown } from "@/components/interactive/RHF/RHFDropdown";
import LoadingSpinner from "@/components/LoadingSpinner";
import {
  createStockFormSchema,
  CreateStockFormInput,
  CreateFormFields,
  stockStatusDropdown,
} from "@/types/medication-stock";
import { Button } from "@/components/interactive/Button/Button";
import ModalToast from "@/components/interactive/ModalToast";

export default function CreateModal({
  setModalIsOpen,
}: {
  setModalIsOpen: React.Dispatch<React.SetStateAction<boolean>>;
}) {
  const utils = trpc.useUtils();

  const form = useForm<CreateStockFormInput, unknown, CreateFormFields>({
    resolver: zodResolver(createStockFormSchema),
  });

  const {
    data: brandWithActiveIngredientData,
    isLoading: brandWithActiveIngredientIsLoading,
    isError: brandWithActiveIngredientIsError,
  } = trpc.medicationBrandRouter.listWithActiveIngredientName.useQuery();

  const createMutation = trpc.medicationStockRouter.create.useMutation({
    onSuccess: () => {
      toast.success("Successfully created!");
      utils.medicationStockRouter.listWithBrandAndActiveIngredient.invalidate();
      form.reset();
      setModalIsOpen(false);
    },
    onError: (err) => {
      console.error(err);
      toast.error("An error has occurred.", { toasterId: "modal" });
    },
  });

  const handleSubmit: SubmitHandler<CreateFormFields> = async (data) => {
    createMutation.mutate(data);
  };

  return (
    <Modal title="Add New Stock" onClose={() => setModalIsOpen(false)}>
      <ModalToast />
      <FormProvider {...form}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            form.handleSubmit(handleSubmit)(e);
          }}
        >
          <RHFInput
            name="location"
            label="Location"
            type="text"
            className="mb-4"
            isRequired
          />
          <RHFInput
            name="quantity"
            label="Quantity"
            type="number"
            registerOptions={{
              valueAsNumber: true,
              min: {
                value: 1,
                message: "Please input only positive values.",
              },
            }}
            className="mb-4"
            isRequired
          />
          <RHFInput
            name="expiry"
            label="Expiry Date"
            type="date"
            className="mb-4"
            isRequired
          />

          {brandWithActiveIngredientIsLoading && (
            <LoadingSpinner message="Loading brands with active ingredients..." />
          )}

          {brandWithActiveIngredientIsError &&
            "An error has occurred while loading the dropdown options for brand + active ingredient. Please refresh the page."}

          {!brandWithActiveIngredientIsError &&
            !brandWithActiveIngredientIsLoading && (
              <RHFDropdown
                name="medicationBrandId"
                label="Brand + Active Ingredient"
                dropdownOptions={brandWithActiveIngredientData!.map((elem) => ({
                  value: elem.id.toString(),
                  label: `${elem.activeIngredientName} (${elem.name})`,
                }))}
                className="mb-4"
                isRequired
              />
            )}

          <RHFDropdown
            name="stockStatus"
            label="Status"
            dropdownOptions={stockStatusDropdown}
            className="mb-4"
            isRequired
          />
          <RHFInput
            name="remarks"
            label="Remarks"
            type="text"
            className="mb-8"
          />
          <div className="flex flex-row gap-2">
            <Button
              colour="emerald"
              disabled={createMutation.isPending}
              type="submit"
              title={createMutation.isPending ? "Saving..." : "Save"}
            />
            <Button
              title="Cancel"
              colour="red"
              onClick={() => {
                form.reset();
                setModalIsOpen(false);
              }}
            />
          </div>
        </form>
      </FormProvider>
    </Modal>
  );
}
