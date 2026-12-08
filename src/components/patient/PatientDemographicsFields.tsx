import { RHFInput } from "@/components/interactive/RHF/RHFInput";
import { RHFDropdown } from "@/components/interactive/RHF/RHFDropdown";
import { genderDropdown } from "@/types/patient";

/**
 * The nine patient demographics fields, shared by registration and editing.
 * Must be rendered inside a `FormProvider`. Both forms extend
 * `patientDemographicsSchema` (see `@/lib/validation/patients`); registration
 * remarks and child vitals live in `PatientRegistrationFields`.
 */
export function PatientDemographicsFields() {
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-6">
      <RHFInput name="name" label="Name" type="text" isRequired />
      <RHFInput
        name="identificationNumber"
        label="Identification Number"
        type="text"
      />
      <RHFInput
        name="contactNo"
        label="Contact Number"
        type="text"
        isRequired
      />
      <RHFDropdown
        name="gender"
        label="Gender"
        dropdownOptions={genderDropdown}
        isRequired
      />
      <RHFInput
        name="drugAllergy"
        label="Drug Allergy"
        type="text"
        isRequired
      />
      <RHFInput
        name="dateOfBirth"
        label="Date of Birth"
        type="date"
        isRequired
      />
      <RHFInput
        name="hasPoorCard"
        label="Has POOR Card?"
        type="checkbox"
        className="flex flex-row-reverse"
      />
      <RHFInput
        name="hasBS2Card"
        label="Has BS2 Card?"
        type="checkbox"
        className="flex flex-row-reverse"
      />
      <RHFInput
        name="hasSabaiCard"
        label="Has Sabai Card?"
        type="checkbox"
        className="flex flex-row-reverse"
      />
    </div>
  );
}
