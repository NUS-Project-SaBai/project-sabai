import { withForm } from "@/components/form/app-form";
import type { PatientDemographicsValues } from "@/lib/validation/patients";
import { genderDropdown } from "@/types/patient";

/**
 * The nine patient demographics fields, shared by registration and editing.
 * Both forms use `patientDemographicsSchema` (see `@/lib/validation/patients`)
 * and pass their form in, so this JSX is the only place the field names and
 * labels are declared.
 *
 * `defaultValues` only drives the child form's type-checking; the parent form
 * owns the actual state.
 */
const demographicsDefaults: PatientDemographicsValues = {
  name: "",
  identificationNumber: "",
  contactNo: "",
  gender: "male",
  drugAllergy: "",
  dateOfBirth: "",
  hasPoorCard: false,
  hasBS2Card: false,
  hasSabaiCard: false,
};

export const PatientDemographicsFields = withForm({
  defaultValues: demographicsDefaults,
  render: function Render({ form }) {
    return (
      <div className="grid grid-cols-2 gap-x-6 gap-y-6">
        <form.AppField name="name">
          {(field) => <field.TextField label="Name" isRequired />}
        </form.AppField>
        <form.AppField name="identificationNumber">
          {(field) => (
            <field.TextField label="Identification Number" isRequired />
          )}
        </form.AppField>
        <form.AppField name="contactNo">
          {(field) => <field.TextField label="Contact Number" isRequired />}
        </form.AppField>
        <form.AppField name="gender">
          {(field) => (
            <field.SelectField
              label="Gender"
              dropdownOptions={genderDropdown}
              isRequired
            />
          )}
        </form.AppField>
        <form.AppField name="drugAllergy">
          {(field) => <field.TextField label="Drug Allergy" isRequired />}
        </form.AppField>
        <form.AppField name="dateOfBirth">
          {(field) => (
            <field.TextField label="Date of Birth" type="date" isRequired />
          )}
        </form.AppField>
        <form.AppField name="hasPoorCard">
          {(field) => <field.CheckboxField label="Has POOR Card?" />}
        </form.AppField>
        <form.AppField name="hasBS2Card">
          {(field) => <field.CheckboxField label="Has BS2 Card?" />}
        </form.AppField>
        <form.AppField name="hasSabaiCard">
          {(field) => <field.CheckboxField label="Has Sabai Card?" />}
        </form.AppField>
      </div>
    );
  },
});
