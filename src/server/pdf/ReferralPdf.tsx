import path from "node:path";
import type { ReactNode } from "react";
import {
  Document,
  Font,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import type { RouterOutput } from "@/utils/trpc";
import {
  calculateAge,
  formatPatientCode,
  formatPatientNameWithId,
} from "@/lib/utils/patient";
import { formatDate } from "@/lib/utils/date";
import { capitalise } from "@/lib/utils/string";
import { REFERRAL_SERVICE_CLASS_LABELS } from "@/lib/constants/referralServiceClasses";
import { GUARDIANS_CONTACTED_LABELS } from "@/lib/constants/referralGuardiansContacted";

export type ReferralPdfData = RouterOutput["referralRouter"]["getPdfData"];

// Consult and referral dates are printed as the clinic's calendar day.
const CLINIC_TIME_ZONE = "Asia/Phnom_Penh";

// Noto Sans Khmer has no Latin letters or digits, so every style lists
// Noto Sans first and react-pdf falls back to the Khmer font per character.
// The fonts are read from disk at render time; next.config.ts traces them
// into the serverless function.
const FONT_DIR = path.join(process.cwd(), "src/server/pdf/fonts");
Font.register({
  family: "NotoSans",
  fonts: [
    { src: path.join(FONT_DIR, "NotoSans-Regular.ttf") },
    { src: path.join(FONT_DIR, "NotoSans-Bold.ttf"), fontWeight: "bold" },
  ],
});
Font.register({
  family: "NotoSansKhmer",
  fonts: [
    { src: path.join(FONT_DIR, "NotoSansKhmer-Regular.ttf") },
    { src: path.join(FONT_DIR, "NotoSansKhmer-Bold.ttf"), fontWeight: "bold" },
  ],
});
// Khmer has no spaces between words; without this react-pdf hyphenates
// long Khmer runs at arbitrary points.
Font.registerHyphenationCallback((word) => [word]);

const styles = StyleSheet.create({
  page: {
    fontFamily: ["NotoSans", "NotoSansKhmer"],
    fontSize: 10.5,
    lineHeight: 1.5,
    paddingTop: 48,
    paddingBottom: 48,
    paddingHorizontal: 48,
    color: "#1e293b",
  },
  pageHeader: {
    position: "absolute",
    top: 20,
    left: 48,
    right: 48,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8.5,
    color: "#64748b",
  },
  title: { fontSize: 16, fontWeight: "bold", marginBottom: 2 },
  subtitle: { fontSize: 10, color: "#64748b", marginBottom: 14 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "bold",
    marginTop: 14,
    marginBottom: 4,
    paddingBottom: 2,
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
  },
  row: { flexDirection: "row", marginBottom: 2 },
  label: { width: 150, fontWeight: "bold" },
  value: { flex: 1 },
  stackedField: { marginBottom: 6 },
  stackedFieldLabel: { fontWeight: "bold" },
  empty: { color: "#94a3b8" },
});

const NOT_RECORDED = "Not recorded";

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <View style={styles.row} wrap={false}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, value ? {} : styles.empty]}>
        {value || NOT_RECORDED}
      </Text>
    </View>
  );
}

// Room for two body lines (10.5pt × 1.5 line height). A body that splits keeps
// at least two lines (react-pdf's default orphans), so this keeps the label
// on the same page as the start of its body.
const STACKED_FIELD_LABEL_PRESENCE = 32;
// Room for about two rows under a section title, so a title never ends a page.
const SECTION_TITLE_PRESENCE = 40;

/**
 * A Field stacked for free text that can run long: label on its own line,
 * body below it and free to break across pages.
 * Pass `children` instead of `value` for a body that is not a single string.
 *
 * A fragment, not a View: react-pdf only honours minPresenceAhead on an element
 * with earlier siblings in the same container, so the label must sit in the
 * page's flow rather than first inside its own View.
 */
function StackedField({
  label,
  value,
  children,
}: {
  label: string;
  value?: string | null;
  children?: ReactNode;
}) {
  return (
    <>
      <Text
        style={styles.stackedFieldLabel}
        minPresenceAhead={STACKED_FIELD_LABEL_PRESENCE}
      >
        {label}
      </Text>
      <View style={styles.stackedField}>
        {children ?? (
          <Text style={value ? {} : styles.empty}>{value || NOT_RECORDED}</Text>
        )}
      </View>
    </>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <Text style={styles.sectionTitle} minPresenceAhead={SECTION_TITLE_PRESENCE}>
      {children}
    </Text>
  );
}

// Goes into the Content-Disposition header as filename="…", so keep it to
// letters, digits, _ and -. A " would end the filename early. Node refuses
// line breaks (which would let the value inject a header of its own) and
// characters such as Khmer, so those would fail the download with a 500, and
// browsers decode other non-ASCII characters inconsistently.
export function referralPdfFilename(
  data: Pick<ReferralPdfData, "patient" | "village"> & {
    referral: { id: number };
  },
) {
  const code = formatPatientCode(data.village.code, data.patient.id).replace(
    /[^A-Za-z0-9_-]/g,
    "_",
  );
  return `referral${data.referral.id}_${code}.pdf`;
}

function ReferralBoothPdf({
  referral,
  partner,
}: {
  referral: Pick<
    ReferralPdfData["referral"],
    | "classOfService"
    | "guardiansContacted"
    | "descriptionOfService"
    | "patientSummaryFromScreening"
    | "remarksAtBooth"
  >;
  partner: ReferralPdfData["partner"];
}) {
  const classOfService =
    referral.classOfService &&
    REFERRAL_SERVICE_CLASS_LABELS[referral.classOfService];
  const guardiansContacted =
    referral.guardiansContacted &&
    GUARDIANS_CONTACTED_LABELS[referral.guardiansContacted];
  return (
    <>
      <SectionTitle>Referral Booth</SectionTitle>
      <Field label="Clinic Referred To" value={partner?.name} />
      <Field label="Class of Service" value={classOfService} />
      <Field label="Guardians Contacted" value={guardiansContacted} />
      <StackedField
        label="Description of Service"
        value={referral.descriptionOfService}
      />
      <StackedField
        label="Patient Summary from Screening"
        value={referral.patientSummaryFromScreening}
      />
      <StackedField label="Remarks" value={referral.remarksAtBooth} />
    </>
  );
}

function ReferralPdf({ data }: { data: ReferralPdfData }) {
  const { referral, consult, doctor, patient, village, partner, diagnoses } =
    data;
  const clinicDate = (value: Date) =>
    formatDate(value, { timeZone: CLINIC_TIME_ZONE });

  const patientCode = formatPatientCode(village.code, patient.id);
  const ageAtConsult = calculateAge(patient.dateOfBirth, consult.date);
  const gender = capitalise(patient.gender);
  const dateOfBirth = `${formatDate(patient.dateOfBirth)} (age ${ageAtConsult} at consult)`;
  const referredOn = clinicDate(referral.createdAt);
  const consultDate = clinicDate(consult.date);

  return (
    <Document
      title={`Referral Report — ${patientCode}`}
      creator="Project SaBai"
      producer="Project SaBai"
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.pageHeader} fixed>
          <Text>Project SaBai · Referral #{referral.id}</Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `${patientCode} · Page ${pageNumber} of ${totalPages}`
            }
          />
        </View>

        <Text style={styles.title}>Referral Report — {patientCode}</Text>
        <Text style={styles.subtitle}>Referred on {referredOn}</Text>

        {/* Labels and section names follow the referral and consult pages. */}
        <SectionTitle>Patient Details</SectionTitle>
        <Field
          label="Name"
          value={formatPatientNameWithId(patient.id, patient.name)}
        />
        <Field label="Patient ID" value={patientCode} />
        <Field label="Village" value={village.name} />
        <Field label="Gender" value={gender} />
        <Field label="Date of Birth" value={dateOfBirth} />
        <Field label="Drug Allergy" value={patient.drugAllergy} />

        <SectionTitle>Referral</SectionTitle>
        <Field label="Referral Type" value={referral.referredFor} />
        <StackedField label="Referral Notes" value={referral.referralNotes} />

        <ReferralBoothPdf referral={referral} partner={partner} />

        <SectionTitle>Consultation</SectionTitle>
        <Field label="Date" value={consultDate} />
        <Field label="Doctor" value={doctor.name} />
        <StackedField
          label="Past Medical History"
          value={consult.pastMedicalHistory}
        />
        <StackedField label="Consultation" value={consult.consultation} />
        <StackedField label="Diagnoses">
          {diagnoses.length === 0 ? (
            <Text style={styles.empty}>{NOT_RECORDED}</Text>
          ) : (
            diagnoses.map((d, i) => (
              <Text key={i}>
                • {d.category ?? "-"}: {d.details}
              </Text>
            ))
          )}
        </StackedField>
        <StackedField label="Plan" value={consult.treatmentPlan} />
        <StackedField label="Remarks" value={consult.remarks} />
      </Page>
    </Document>
  );
}

export function renderReferralPdf(data: ReferralPdfData) {
  return renderToBuffer(<ReferralPdf data={data} />);
}

export type DentalReferralPdfData =
  RouterOutput["referralRouter"]["getDentalPdfData"];

export function dentalReferralPdfFilename(data: DentalReferralPdfData) {
  return `dental-${referralPdfFilename(data)}`;
}

export function renderDentalReferralPdf({
  referral,
  patient,
  village,
  partner,
}: DentalReferralPdfData) {
  const code = formatPatientCode(village.code, patient.id);
  return renderToBuffer(
    <Document
      title={`Dental Referral Report — ${code}`}
      creator="Project SaBai"
      producer="Project SaBai"
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.pageHeader} fixed>
          <Text>Project SaBai · Dental Referral #{referral.id}</Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `${code} · Page ${pageNumber} of ${totalPages}`
            }
          />
        </View>
        <Text style={styles.title}>Dental Referral Report — {code}</Text>
        <Text style={styles.subtitle}>
          Referred on{" "}
          {formatDate(referral.createdAt, {
            timeZone: CLINIC_TIME_ZONE,
          })}
        </Text>
        <SectionTitle>Patient Details</SectionTitle>
        <Field
          label="Name"
          value={formatPatientNameWithId(patient.id, patient.name)}
        />
        <Field label="Patient ID" value={code} />
        <Field label="Village" value={village.name} />
        <Field label="Gender" value={capitalise(patient.gender)} />
        <Field label="Date of Birth" value={formatDate(patient.dateOfBirth)} />
        <Field label="Drug Allergy" value={patient.drugAllergy} />
        <SectionTitle>Dental Referral</SectionTitle>
        <Field
          label="Referred For"
          value={referral.reason && capitalise(referral.reason)}
        />
        <Field
          label="Priority"
          value={referral.priority && capitalise(referral.priority)}
        />
        <StackedField label="Referral Notes" value={referral.notes} />
        <StackedField label="Recommended Facility" value={referral.facility} />
        <ReferralBoothPdf referral={referral} partner={partner} />
      </Page>
    </Document>,
  );
}
