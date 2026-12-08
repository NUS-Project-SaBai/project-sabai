import { useEffect } from "react";
import { useFormContext } from "react-hook-form";
import { RHFInput } from "@/components/interactive/RHF/RHFInput";
import { RHFDropdown } from "@/components/interactive/RHF/RHFDropdown";
import { RHFRadio, yesNoOptions } from "@/components/interactive/RHF/RHFRadio";
import { RHFTextArea } from "@/components/interactive/RHF/RHFTextArea";
import { calculateAge } from "@/lib/utils/patient";
import {
  PEDIATRIC_AGE_THRESHOLD,
  SCOLIOSIS_OPTIONS,
} from "@/lib/constants/patients";
import {
  ALL_PUBERTY_ITEMS,
  PUBERTY_ITEMS_BY_GENDER,
} from "@/lib/constants/puberty";
import type { PatientRegistrationValues } from "@/lib/validation/patients";

/**
 * Registration remarks and pediatric child-vitals fields. Shared by patient
 * registration and edit so the two forms cannot drift apart. Must be rendered
 * inside a `FormProvider` typed with `PatientRegistrationValues`.
 */
export function PatientRegistrationFields() {
  const form = useFormContext<PatientRegistrationValues>();

  const dobValue = form.watch("dateOfBirth");
  const genderValue = form.watch("gender");
  const pubertyValues = form.watch(ALL_PUBERTY_ITEMS.map((item) => item.flag));
  const pubertyKey = pubertyValues.join("|");

  // Puberty items depend on gender, and each age is only valid when its
  // milestone is true. Clear stale values so they aren't kept in the form
  // after the gender or the milestone answer changes.
  useEffect(() => {
    const activeItems = genderValue ? PUBERTY_ITEMS_BY_GENDER[genderValue] : [];
    for (const item of ALL_PUBERTY_ITEMS) {
      const isActive = activeItems.includes(item);
      if (!isActive && form.getValues(item.flag) != null) {
        form.setValue(item.flag, null);
      }
      if (
        (!isActive || form.getValues(item.flag) !== true) &&
        form.getValues(item.age) !== undefined
      ) {
        form.setValue(item.age, undefined);
      }
    }
  }, [genderValue, pubertyKey, form]);

  // Use "T00:00:00" to parse as local time — plain "YYYY-MM-DD" is parsed as
  // UTC midnight, which produces wrong age near the 18th-birthday boundary for
  // users west of UTC.
  const patientAge = dobValue
    ? calculateAge(new Date(dobValue + "T00:00:00"))
    : undefined;

  const isPediatric =
    patientAge !== undefined && patientAge < PEDIATRIC_AGE_THRESHOLD;

  const pubertyItems = genderValue ? PUBERTY_ITEMS_BY_GENDER[genderValue] : [];

  return (
    <>
      <RHFTextArea
        name="registrationRemarks"
        label="Registration Remarks"
        textAreaRows={3}
      />
      {isPediatric ? (
        <div className="rounded-lg border border-gray-500 p-4 space-y-4">
          <p className="text-sm font-semibold">Child Vitals</p>
          <RHFDropdown
            name="scoliosis"
            label="Scoliosis"
            dropdownOptions={[...SCOLIOSIS_OPTIONS]}
          />
          <RHFRadio
            name="pallor"
            label="Pallor"
            radioOptions={yesNoOptions}
            inline
          />
          <div className="space-y-4">
            <p className="text-sm font-semibold">Puberty</p>
            {pubertyItems.length === 0 ? (
              <p className="text-sm text-gray-500">
                Select a gender to screen for puberty.
              </p>
            ) : (
              pubertyItems.map(({ flag, age, label, ageLabel }) => (
                <div key={flag} className="space-y-4">
                  <RHFRadio
                    name={flag}
                    label={label}
                    radioOptions={yesNoOptions}
                    inline
                  />
                  {form.watch(flag) === true ? (
                    <RHFInput
                      name={age}
                      label={ageLabel}
                      type="number"
                      min={1}
                    />
                  ) : null}
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
