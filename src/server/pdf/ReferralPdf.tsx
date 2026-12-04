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
import { calculateAge, formatPatientCode } from "@/lib/utils/patient";
import { formatDate } from "@/lib/utils/date";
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
  block: { marginBottom: 6 },
  blockLabel: { fontWeight: "bold" },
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
const BLOCK_LABEL_PRESENCE = 32;
// Room for about two rows under a section title, so a title never ends a page.
const SECTION_TITLE_PRESENCE = 40;

/**
 * Free text that can run long: label on its own line, body may break across pages.
 * Pass `children` instead of `value` for a body that is not a single string.
 *
 * A fragment, not a View: react-pdf only honours minPresenceAhead on an element
 * with earlier siblings in the same container, so the label must sit in the
 * page's flow rather than first inside its own View.
 */
function Block({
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
      <Text style={styles.blockLabel} minPresenceAhead={BLOCK_LABEL_PRESENCE}>
        {label}
      </Text>
      <View style={styles.block}>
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

// Goes into a Content-Disposition header, so keep it to safe ASCII.
export function referralPdfFilename(data: ReferralPdfData) {
  const code = formatPatientCode(data.villageCode, data.patientId).replace(
    /[^A-Za-z0-9_-]/g,
    "_",
  );
  return `referral${data.id}_${code}.pdf`;
}

export function ReferralPdf({ data }: { data: ReferralPdfData }) {
  const patientCode = formatPatientCode(data.villageCode, data.patientId);
  const ageAtConsult = calculateAge(data.patientDateOfBirth, data.consultDate);
  const clinicDate = (value: Date) =>
    formatDate(value, { timeZone: CLINIC_TIME_ZONE });

  return (
    <Document
      title={`Referral Report — ${patientCode}`}
      creator="Project SaBai"
      producer="Project SaBai"
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.pageHeader} fixed>
          <Text>Project SaBai · Referral #{data.id}</Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `${patientCode} · Page ${pageNumber} of ${totalPages}`
            }
          />
        </View>

        <Text style={styles.title}>Referral Report — {patientCode}</Text>
        <Text style={styles.subtitle}>
          Referred on {clinicDate(data.createdAt)}
        </Text>

        {/* Labels and section names follow the referral and consult pages. */}
        <SectionTitle>Patient Details</SectionTitle>
        <Field label="Name" value={data.patientName} />
        <Field label="Patient ID" value={patientCode} />
        <Field label="Village" value={data.villageName} />
        <Field label="Gender" value={capitalise(data.patientGender)} />
        <Field
          label="Date of Birth"
          value={`${formatDate(data.patientDateOfBirth)} (age ${ageAtConsult} at consult)`}
        />
        <Field label="Drug Allergy" value={data.patientDrugAllergy} />

        <SectionTitle>Referral</SectionTitle>
        <Field label="Referral Type" value={data.referredFor} />
        <Block label="Referral Notes" value={data.referralNotes} />

        <SectionTitle>Referral Booth</SectionTitle>
        <Field label="Clinic Referred To" value={data.referredToName} />
        <Field
          label="Class of Service"
          value={
            data.classOfService &&
            REFERRAL_SERVICE_CLASS_LABELS[data.classOfService]
          }
        />
        <Field
          label="Guardians Contacted"
          value={
            data.guardiansContacted &&
            GUARDIANS_CONTACTED_LABELS[data.guardiansContacted]
          }
        />
        <Block
          label="Description of Service"
          value={data.descriptionOfService}
        />
        <Block
          label="Patient Summary from Screening"
          value={data.patientSummaryFromScreening}
        />
        <Block label="Remarks" value={data.remarksAtBooth} />

        <SectionTitle>Consultation</SectionTitle>
        <Field label="Date" value={clinicDate(data.consultDate)} />
        <Field label="Doctor" value={data.doctorName} />
        <Block label="Past Medical History" value={data.pastMedicalHistory} />
        <Block label="Consultation" value={data.consultation} />
        <Block label="Diagnoses">
          {data.diagnoses.length === 0 ? (
            <Text style={styles.empty}>{NOT_RECORDED}</Text>
          ) : (
            data.diagnoses.map((d, i) => (
              <Text key={i}>
                • {d.category ?? "-"}: {d.details}
              </Text>
            ))
          )}
        </Block>
        <Block label="Plan" value={data.treatmentPlan} />
        <Block label="Remarks" value={data.consultRemarks} />
      </Page>
    </Document>
  );
}

export function renderReferralPdf(data: ReferralPdfData) {
  return renderToBuffer(<ReferralPdf data={data} />);
}

function capitalise(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
