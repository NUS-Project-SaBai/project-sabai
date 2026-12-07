import { SelectField } from "@/components/form/fields";

type IngredientDropdownProps = {
  ingredients?: { id: number; name: string }[];
  isLoading: boolean;
  isError: boolean;
  label?: string;
  isRequired?: boolean;
};

export default function IngredientDropdown({
  ingredients,
  isLoading,
  isError,
  label = "",
  isRequired = false,
}: IngredientDropdownProps) {
  if (isLoading) {
    return (
      <span className="text-sm text-muted-foreground">
        Loading active ingredients...
      </span>
    );
  }

  if (isError) {
    return (
      <span className="text-sm text-destructive">
        Unable to load active ingredients.
      </span>
    );
  }

  if (!ingredients?.length) {
    return (
      <span className="text-sm text-muted-foreground">
        No active ingredients available.
      </span>
    );
  }

  return (
    <SelectField<number>
      label={label}
      isRequired={isRequired}
      searchPlaceholder="Search active ingredients…"
      dropdownOptions={ingredients.map((ingredient) => ({
        value: ingredient.id,
        label: ingredient.name,
      }))}
    />
  );
}
