import { useSelector } from "@tanstack/react-form";
import { withForm } from "@/components/form/app-form";
import type { PatientDemographicsValues } from "@/lib/validation/patients";
import { calculateAge } from "@/lib/utils/patient";
import { isFutureDate } from "@/lib/utils/date";
import { genderDropdown } from "@/types/patient";

// Only types the child form; the parent (registration or edit) owns the state.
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

/** "34 years old" for a complete, past YYYY-MM-DD date; otherwise nothing. */
function ageHint(dateOfBirth: string | undefined) {
  if (!dateOfBirth || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth))
    return undefined;
  if (isFutureDate(dateOfBirth)) return undefined;
  // "T00:00:00" parses as local time; a bare date is UTC midnight.
  const age = calculateAge(new Date(`${dateOfBirth}T00:00:00`));
  if (Number.isNaN(age)) return undefined;
  return age === 1 ? "1 year old" : `${age} years old`;
}

/**
 * Name, ID, contact, gender, DOB, drug allergy and cards: two columns on wide
 * screens, one on phones.
 */
export const PatientDemographicsFields = withForm({
  defaultValues: demographicsDefaults,
  render: function Render({ form }) {
    const dateOfBirth = useSelector(
      form.store,
      (state) => state.values.dateOfBirth,
    );

    return (
      <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
        <form.AppField name="name">
          {(field) => (
            <field.TextField
              label="Name"
              isRequired
              autoComplete="off"
              className="sm:col-span-2"
            />
          )}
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
        <form.AppField name="dateOfBirth">
          {(field) => (
            <field.TextField
              label="Date of Birth"
              type="date"
              isRequired
              hint={ageHint(dateOfBirth)}
            />
          )}
        </form.AppField>
        <form.AppField name="identificationNumber">
          {(field) => (
            <field.TextField
              label="Identification Number"
              isRequired
              autoComplete="off"
            />
          )}
        </form.AppField>
        <form.AppField name="contactNo">
          {(field) => (
            <field.TextField
              label="Contact Number"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              isRequired
            />
          )}
        </form.AppField>
        <form.AppField name="drugAllergy">
          {(field) => (
            <field.TextField
              label="Drug Allergy"
              isRequired
              autoComplete="off"
              placeholder="e.g. Penicillin, or None"
              hint="Separate allergies with commas. Write None if there are none."
              className="sm:col-span-2"
            />
          )}
        </form.AppField>
        <fieldset className="border border-border sm:col-span-2">
          <legend className="sr-only">Cards</legend>
          <p
            aria-hidden
            className="border-b border-border bg-muted px-3 py-1 text-xs font-semibold touch:text-sm"
          >
            Cards
          </p>
          <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <form.AppField name="hasPoorCard">
              {(field) => (
                <field.CheckboxField label="POOR card" className="px-3" />
              )}
            </form.AppField>
            <form.AppField name="hasBS2Card">
              {(field) => (
                <field.CheckboxField label="BS2 card" className="px-3" />
              )}
            </form.AppField>
            <form.AppField name="hasSabaiCard">
              {(field) => (
                <field.CheckboxField label="Sabai card" className="px-3" />
              )}
            </form.AppField>
          </div>
        </fieldset>
      </div>
    );
  },
});
