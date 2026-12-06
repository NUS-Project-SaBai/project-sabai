import FormSection from "@/components/interactive/inputs/FormSection";
import {
  TypedRadioField,
  absentPresentRadioOptions,
  toRadioOptions,
  yesNoRadioOptions,
  type TypedRadioOption,
  type TypedRadioValue,
} from "@/components/form/typed-radio-field";
import type { DentalConsultationFormApi } from "@/components/dental/DentalConsultationForm";
import {
  absentPresentNotAssessedValues,
  cariesValues,
  facialSymmetryValues,
  healthyInflamedBleedingValues,
  malocclusionValues,
  normalLimitedValues,
  oralHygieneValues,
  plaqueValues,
} from "@/lib/constants/dental";
import {
  type ExtraoralExam,
  type IntraoralExam,
  extraoralExamSchema,
  intraoralExamSchema,
  nullDefaults,
} from "@/lib/validation/dental";

export type ClinicalExaminationFormValues = ExtraoralExam & IntraoralExam;

export const clinicalExaminationDefaultValues: ClinicalExaminationFormValues = {
  ...nullDefaults(extraoralExamSchema),
  ...nullDefaults(intraoralExamSchema),
};

type ExaminationField = {
  name: keyof ClinicalExaminationFormValues;
  label: string;
  options: TypedRadioOption<TypedRadioValue>[];
};

const extraoralFields: ExaminationField[] = [
  {
    name: "facialSymmetry",
    label: "Facial symmetry",
    options: toRadioOptions(facialSymmetryValues),
  },
  {
    name: "facialSwelling",
    label: "Facial swelling",
    options: absentPresentRadioOptions,
  },
  {
    name: "lymphadenopathy",
    label: "Lymphadenopathy",
    options: toRadioOptions(absentPresentNotAssessedValues),
  },
  {
    name: "mouthOpening",
    label: "Mouth opening",
    options: toRadioOptions(normalLimitedValues),
  },
];

const intraoralFields: ExaminationField[] = [
  {
    name: "oralHygiene",
    label: "Oral hygiene",
    options: toRadioOptions(oralHygieneValues),
  },
  {
    name: "plaque",
    label: "Plaque",
    options: toRadioOptions(plaqueValues),
  },
  {
    name: "calculus",
    label: "Calculus",
    options: absentPresentRadioOptions,
  },
  {
    name: "gingivalCondition",
    label: "Gingival condition",
    options: toRadioOptions(healthyInflamedBleedingValues),
  },
  {
    name: "caries",
    label: "Caries",
    options: toRadioOptions(cariesValues),
  },
  {
    name: "missingTeeth",
    label: "Missing teeth",
    options: yesNoRadioOptions,
  },
  {
    name: "fracturedTeeth",
    label: "Fractured teeth",
    options: absentPresentRadioOptions,
  },
  {
    name: "mucosalLesions",
    label: "Mucosal lesions",
    options: absentPresentRadioOptions,
  },
  {
    name: "malocclusion",
    label: "Malocclusion",
    options: toRadioOptions(malocclusionValues),
  },
];

function ExaminationGroup({
  title,
  fields,
  form,
}: {
  title: string;
  fields: ExaminationField[];
  form: DentalConsultationFormApi;
}) {
  return (
    <div>
      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
        {title}
      </h4>
      <div className="grid grid-cols-1 gap-x-6 gap-y-1 md:grid-cols-2 lg:grid-cols-3">
        {fields.map((field) => (
          <form.AppField key={field.name} name={field.name}>
            {(subField) => (
              <TypedRadioField
                field={subField}
                label={field.label}
                options={field.options}
                inline
              />
            )}
          </form.AppField>
        ))}
      </div>
    </div>
  );
}

/** Clinical examination section for the dental consultation. */
export function ClinicalExaminationSection({
  form,
}: {
  form: DentalConsultationFormApi;
}) {
  return (
    <FormSection
      title="Clinical Examination"
      description="Extraoral and intraoral findings."
    >
      <div className="space-y-4">
        <ExaminationGroup
          title="A. Extraoral examination"
          fields={extraoralFields}
          form={form}
        />
        <ExaminationGroup
          title="B. Intraoral examination"
          fields={intraoralFields}
          form={form}
        />
      </div>
    </FormSection>
  );
}
