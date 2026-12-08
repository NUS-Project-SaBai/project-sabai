import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRouter } from "next/router";
import { Toaster, toast } from "react-hot-toast";
import type { DentalWithDiagnoses } from "@/db/schema/dental";
import type { UploadedPhoto } from "@/components/patient-documents/TakePhotoModal";
import PatientDentalPage from "@/pages/dental/[id]";
import { formatVisitDate } from "@/lib/utils/visit";
import { trpc } from "@/utils/trpc";

vi.mock("next/router", () => ({ useRouter: vi.fn() }));
vi.mock("@/components/layouts/withDefaultLayout", () => ({
  default: (page: React.ReactNode) => page,
}));
vi.mock("@/components/layouts/PatientTopMenuLayout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
// Stands in for the camera / file picker: "uploads" a photo as file 77 as soon as it opens.
const CAPTURED = "data:image/jpeg;base64,aGVsbG8=";
const UPLOADED = "data:image/jpeg;base64,dXBsb2Fk";
vi.mock("@/components/patient-documents/TakePhotoModal", () => ({
  default: ({
    onUploaded,
    onClose,
  }: {
    onUploaded: (photo: UploadedPhoto) => void;
    onClose: () => void;
  }) => (
    <button
      type="button"
      onClick={() => {
        onUploaded({ fileId: 77, dataUrl: CAPTURED });
        onClose();
      }}
    >
      Fake capture
    </button>
  ),
}));
vi.mock("@/components/patient-documents/UploadPhotoModal", () => ({
  default: ({
    onUploaded,
    onClose,
  }: {
    onUploaded: (photo: UploadedPhoto) => void;
    onClose: () => void;
  }) => (
    <button
      type="button"
      onClick={() => {
        onUploaded({ fileId: 88, dataUrl: UPLOADED });
        onClose();
      }}
    >
      Fake file upload
    </button>
  ),
}));
vi.mock("@/utils/trpc", () => ({
  trpc: {
    useUtils: vi.fn(),
    patientsRouter: { getById: { useQuery: vi.fn() } },
    visitsRouter: { getByPatientId: { useQuery: vi.fn() } },
    dentalRouter: {
      getByVisitId: { useQuery: vi.fn() },
      create: { useMutation: vi.fn() },
      update: { useMutation: vi.fn() },
    },
    filesRouter: { listByVisitId: { useQuery: vi.fn() } },
  },
}));

const router = vi.mocked(useRouter);
const patientQuery = vi.mocked(trpc.patientsRouter.getById.useQuery);
const visitsQuery = vi.mocked(trpc.visitsRouter.getByPatientId.useQuery);
const dentalQuery = vi.mocked(trpc.dentalRouter.getByVisitId.useQuery);
const createMutation = vi.mocked(trpc.dentalRouter.create.useMutation);
const updateMutation = vi.mocked(trpc.dentalRouter.update.useMutation);
const attachmentsQuery = vi.mocked(trpc.filesRouter.listByVisitId.useQuery);
const latest = { id: 20, date: new Date("2025-06-15T10:30:00") };
const older = { id: 10, date: new Date("2024-06-15T10:30:00") };

type DentalRecord = DentalWithDiagnoses & { mouthPhotoUrl: string | null };

/** A saved dental row; columns the form doesn't read are left out. */
const dentalRecord = (fields: Partial<DentalRecord>) =>
  ({ diagnoses: [], ...fields }) as DentalRecord;
/** Saved diagnosis rows for a dental record, in entry order. */
const diagnosisRows = (dentalId: number, descriptions: string[]) =>
  descriptions.map((description, index) => ({
    id: index + 1,
    dentalId,
    description,
  }));

// Saved records per visit id; a missing entry means no record yet.
let savedRecords: Record<number, DentalRecord> = {};
const createMutate = vi.fn();
const updateMutate = vi.fn();
const setData = vi.fn();
const invalidate = vi.fn();
type MutationOptions = {
  onSuccess: (saved: DentalRecord) => void;
  onError: (error: { data?: { code?: string } }) => void;
};
let createOptions: MutationOptions;

beforeEach(() => {
  toast.remove();
  savedRecords = {};
  vi.mocked(trpc.useUtils).mockReturnValue({
    referralRouter: { invalidate: vi.fn() },
    dentalRouter: { getByVisitId: { setData, invalidate } },
  } as unknown as ReturnType<typeof trpc.useUtils>);
  dentalQuery.mockImplementation(
    (input) =>
      ({
        data: savedRecords[(input as { visitId: number }).visitId] ?? null,
        isLoading: false,
        isError: false,
      }) as unknown as ReturnType<typeof dentalQuery>,
  );
  createMutation.mockImplementation((options) => {
    createOptions = options as unknown as MutationOptions;
    return { mutate: createMutate, isPending: false } as unknown as ReturnType<
      typeof createMutation
    >;
  });
  updateMutation.mockReturnValue({
    mutate: updateMutate,
    isPending: false,
  } as unknown as ReturnType<typeof updateMutation>);
  attachmentsQuery.mockReturnValue({
    data: [],
    isLoading: false,
    isError: false,
  } as unknown as ReturnType<typeof attachmentsQuery>);
  router.mockReturnValue({
    query: { id: "1" },
    isReady: true,
  } as unknown as ReturnType<typeof useRouter>);
  patientQuery.mockReturnValue({
    data: {
      id: 1,
      name: "John Doe",
      patientImageUrl: "https://example.com/patient-photo.jpg",
    },
    isLoading: false,
    isError: false,
  } as unknown as ReturnType<typeof patientQuery>);
  visitsQuery.mockReturnValue({
    data: [latest, older],
    isLoading: false,
    isError: false,
  } as unknown as ReturnType<typeof visitsQuery>);
});

test("shows the patient's photo in the page heading", () => {
  render(<PatientDentalPage />);

  expect(screen.getByRole("img", { name: "John Doe" })).toHaveAttribute(
    "src",
    "https://example.com/patient-photo.jpg",
  );
});

test("selects the newest visit and preserves a manual choice on refetch, then resets for a different patient", async () => {
  const user = userEvent.setup();
  const { rerender } = render(<PatientDentalPage />);
  expect(
    screen.getByText("No attachments for this consultation."),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Upload Document" }),
  ).toBeInTheDocument();
  const latestDate = formatVisitDate(latest.date);
  const olderDate = formatVisitDate(older.date);
  await waitFor(() =>
    expect(
      screen.getByRole("combobox", { name: /Choose visit/ }),
    ).toHaveDisplayValue(latestDate),
  );
  const visitSelect = screen.getByRole("combobox", { name: /Choose visit/ });
  await user.selectOptions(visitSelect, olderDate);
  expect(visitSelect).toHaveDisplayValue(olderDate);

  visitsQuery.mockReturnValue({
    data: [{ ...latest }, { ...older }],
    isLoading: false,
    isError: false,
  } as unknown as ReturnType<typeof visitsQuery>);
  rerender(<PatientDentalPage />);
  expect(visitSelect).toHaveDisplayValue(olderDate);

  router.mockReturnValue({
    query: { id: "2" },
    isReady: true,
  } as unknown as ReturnType<typeof useRouter>);
  patientQuery.mockReturnValue({
    data: { id: 2, name: "Jane Doe" },
    isLoading: false,
    isError: false,
  } as unknown as ReturnType<typeof patientQuery>);
  rerender(<PatientDentalPage />);
  await waitFor(() =>
    expect(
      screen.getByRole("combobox", { name: /Choose visit/ }),
    ).toHaveDisplayValue(latestDate),
  );
  expect(screen.getByRole("heading", { name: /Jane Doe/ })).toBeInTheDocument();
});

test("shows a loading message while the router is not ready", () => {
  router.mockReturnValue({
    query: {},
    isReady: false,
  } as unknown as ReturnType<typeof useRouter>);

  render(<PatientDentalPage />);

  expect(screen.getByText("Loading patient and visits...")).toBeInTheDocument();
  expect(patientQuery).not.toHaveBeenCalled();
  expect(visitsQuery).not.toHaveBeenCalled();
});

test("shows a loading message while patient data is loading", () => {
  patientQuery.mockReturnValue({
    data: undefined,
    isLoading: true,
    isError: false,
  } as unknown as ReturnType<typeof patientQuery>);

  render(<PatientDentalPage />);

  expect(screen.getByText("Loading patient and visits...")).toBeInTheDocument();
});

test("shows a loading message while visits data is loading", () => {
  visitsQuery.mockReturnValue({
    data: undefined,
    isLoading: true,
    isError: false,
  } as unknown as ReturnType<typeof visitsQuery>);

  render(<PatientDentalPage />);

  expect(screen.getByText("Loading patient and visits...")).toBeInTheDocument();
});

test("shows the no-visits state", () => {
  visitsQuery.mockReturnValue({
    data: [],
    isLoading: false,
    isError: false,
  } as unknown as ReturnType<typeof visitsQuery>);
  render(<PatientDentalPage />);
  expect(
    screen.getByText(/No visits found for this patient/),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { name: "Dental History" }),
  ).not.toBeInTheDocument();
});

test("renders every dental history question with its options", () => {
  render(<PatientDentalPage />);
  expect(
    screen.getByRole("heading", { name: "Dental History" }),
  ).toBeInTheDocument();

  const expected: Record<string, string[]> = {
    "Previous dental visit": ["Yes", "No", "Unknown"],
    "Previous dental treatment": ["Yes", "No", "Unknown"],
    Toothache: ["Yes", "No"],
    Extraction: ["Yes", "No"],
    "Dental trauma": ["Yes", "No"],
    "Current toothache": ["Yes", "No"],
    "Tooth sensitivity": ["Yes", "No"],
    "Bleeding gums": ["Yes", "No"],
    "Brushing frequency": [
      "More than twice a day",
      "Once a day",
      "Less than once a day",
      "Never",
    ],
    "Fluoride toothpaste": ["Yes", "No", "Unknown"],
    "Sugar consumption": ["Low", "Moderate", "High"],
  };
  for (const [question, options] of Object.entries(expected)) {
    const group = screen.getByRole("radiogroup", { name: question });
    const radios = within(group).getAllByRole("radio");
    expect(radios.map((radio) => radio.closest("label")?.textContent)).toEqual(
      options,
    );
    radios.forEach((radio) => expect(radio).not.toBeChecked());
  }
  expect(
    screen.getByLabelText("Other dental history (optional)"),
  ).toHaveAttribute("maxLength", "255");
});

test("renders every clinical examination question with its options", () => {
  render(<PatientDentalPage />);
  expect(
    screen.getByRole("heading", { name: "Clinical Examination" }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "A. Extraoral examination" }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "B. Intraoral examination" }),
  ).toBeInTheDocument();

  const expected: Record<string, string[]> = {
    "Facial symmetry": ["Normal", "Asymmetrical"],
    "Facial swelling": ["Absent", "Present"],
    Lymphadenopathy: ["Absent", "Present", "Not assessed"],
    "Mouth opening": ["Normal", "Limited"],
    "Oral hygiene": ["Good", "Fair", "Poor"],
    Plaque: ["None", "Mild", "Moderate", "Heavy"],
    Calculus: ["Absent", "Present"],
    "Gingival condition": ["Healthy", "Inflamed", "Bleeding"],
    Caries: ["Absent", "Non-cavitated", "Cavitated"],
    "Missing teeth": ["Yes", "No"],
    "Fractured teeth": ["Absent", "Present"],
    "Mucosal lesions": ["Absent", "Present"],
    Malocclusion: ["Not suspected", "Suspected"],
  };
  for (const [question, options] of Object.entries(expected)) {
    const group = screen.getByRole("radiogroup", { name: question });
    const radios = within(group).getAllByRole("radio");
    expect(radios.map((radio) => radio.closest("label")?.textContent)).toEqual(
      options,
    );
    radios.forEach((radio) => expect(radio).not.toBeChecked());
  }
  // The visit picker is the only dropdown; every question above is a radio group.
  expect(screen.getAllByRole("combobox")).toEqual([
    screen.getByRole("combobox", { name: /Choose visit/ }),
  ]);
});

test("Add Diagnosis shows a new textbox each click and Remove deletes one", async () => {
  const user = userEvent.setup();
  render(<PatientDentalPage />);
  expect(
    screen.getByRole("heading", { name: "Dental Diagnosis" }),
  ).toBeInTheDocument();
  expect(screen.queryByLabelText(/^Diagnosis \d+$/)).not.toBeInTheDocument();

  await user.click(addDiagnosisButton());
  expect(diagnosisInput(1)).toHaveValue("");
  await user.type(diagnosisInput(1), "Caries on 36");
  await user.click(addDiagnosisButton());
  await user.type(diagnosisInput(2), "Gingivitis");

  await user.click(screen.getByRole("button", { name: "Remove diagnosis 1" }));
  expect(diagnosisInput(1)).toHaveValue("Gingivitis");
  expect(screen.queryByLabelText("Diagnosis 2")).not.toBeInTheDocument();
});

test("renders a treatment row with status, operator and tooth number for each treatment", () => {
  render(<PatientDentalPage />);
  expect(
    screen.getByRole("heading", { name: "Treatment Provided" }),
  ).toBeInTheDocument();

  for (const treatment of ["Fluoride", "Sealant", "SDF", "Scaling"]) {
    const radios = within(
      screen.getByRole("radiogroup", { name: treatment }),
    ).getAllByRole("radio");
    expect(radios.map((radio) => radio.closest("label")?.textContent)).toEqual([
      "Done",
      "Not done",
    ]);
    radios.forEach((radio) => expect(radio).not.toBeChecked());

    const operator = screen.getByLabelText(`${treatment} operator`);
    expect(operator).toHaveAttribute("type", "text");
    expect(operator).toHaveAttribute("placeholder", "e.g. Dr Lim");
    expect(operator).toHaveAttribute("maxLength", "255");
    const toothNumber = screen.getByLabelText(`${treatment} tooth no.`);
    expect(toothNumber).toHaveAttribute("type", "text");
    expect(toothNumber).toHaveAttribute("placeholder", "e.g. 36, 46");
    expect(toothNumber).toHaveAttribute("maxLength", "255");
  }
});

test("renders the remarks section", () => {
  render(<PatientDentalPage />);
  expect(screen.getByRole("heading", { name: "Remarks" })).toBeInTheDocument();
  const input = screen.getByLabelText("Remarks");
  expect(input.tagName).toBe("TEXTAREA");
  expect(input).toHaveValue("");
  expect(input).toHaveAttribute("maxLength", "255");
  expect(input).toHaveAttribute("placeholder", "Additional notes...");
});

test("renders the chief complaint section", () => {
  render(<PatientDentalPage />);
  expect(
    screen.getByRole("heading", { name: "Chief Complaint" }),
  ).toBeInTheDocument();
  const input = screen.getByLabelText("Chief complaint");
  expect(input).toHaveValue("");
  expect(input).toHaveAttribute("maxLength", "255");
  expect(input).toHaveAttribute(
    "placeholder",
    "What brings the patient to the dental station?",
  );
});

test("selecting a dental history option checks only that option within its question", async () => {
  const user = userEvent.setup();
  render(<PatientDentalPage />);
  const toothache = screen.getByRole("radiogroup", { name: "Toothache" });
  const currentToothache = screen.getByRole("radiogroup", {
    name: "Current toothache",
  });

  await user.click(within(toothache).getByRole("radio", { name: "Yes" }));
  expect(within(toothache).getByRole("radio", { name: "Yes" })).toBeChecked();
  expect(
    within(currentToothache).getByRole("radio", { name: "Yes" }),
  ).not.toBeChecked();

  await user.click(within(toothache).getByRole("radio", { name: "No" }));
  expect(
    within(toothache).getByRole("radio", { name: "Yes" }),
  ).not.toBeChecked();
  expect(within(toothache).getByRole("radio", { name: "No" })).toBeChecked();
});

test("passes the numeric URL ID to both queries", () => {
  render(<PatientDentalPage />);
  expect(patientQuery).toHaveBeenCalledWith({ id: 1 }, { enabled: true });
  expect(visitsQuery).toHaveBeenCalledWith({ patientId: 1 }, { enabled: true });
});

test("shows an error when a patient query fails", () => {
  patientQuery.mockReturnValue({
    data: undefined,
    isLoading: false,
    isError: true,
  } as unknown as ReturnType<typeof patientQuery>);
  render(<PatientDentalPage />);
  expect(
    screen.getByText(/Unable to load patient and visits/),
  ).toBeInTheDocument();
});

const radio = (question: string, option: string) =>
  within(screen.getByRole("radiogroup", { name: question })).getByRole(
    "radio",
    { name: option },
  );
const otherHistoryInput = () =>
  screen.getByLabelText("Other dental history (optional)");
const chiefComplaintInput = () => screen.getByLabelText("Chief complaint");
const remarksInput = () => screen.getByLabelText("Remarks");
const diagnosisInput = (n: number) => screen.getByLabelText(`Diagnosis ${n}`);
const addDiagnosisButton = () =>
  screen.getByRole("button", { name: "Add Diagnosis +" });

test("loads each visit's saved record when switching visits and discards unsaved edits", async () => {
  const user = userEvent.setup();
  savedRecords = {
    [latest.id]: dentalRecord({
      id: 1,
      visitId: latest.id,
      toothache: true,
      brushingFrequency: "once a day",
      otherDentalHistory: "Braces",
      chiefComplaint: "Pain in lower left molar",
      calculus: true,
      plaque: "heavy",
      diagnoses: diagnosisRows(1, ["Caries on 36", "Gingivitis"]),
      remarks: "Review in 6 months",
      sdfStatus: "done",
      sdfOperator: "Dr Tan",
      sdfToothNumber: "36, 46",
    }),
    [older.id]: dentalRecord({ id: 2, visitId: older.id, toothache: false }),
  };
  render(<PatientDentalPage />);
  const latestDate = formatVisitDate(latest.date);
  const olderDate = formatVisitDate(older.date);

  await waitFor(() => expect(radio("Toothache", "Yes")).toBeChecked());
  expect(radio("Brushing frequency", "Once a day")).toBeChecked();
  expect(otherHistoryInput()).toHaveValue("Braces");
  expect(chiefComplaintInput()).toHaveValue("Pain in lower left molar");
  expect(radio("Calculus", "Present")).toBeChecked();
  expect(radio("Plaque", "Heavy")).toBeChecked();
  expect(diagnosisInput(1)).toHaveValue("Caries on 36");
  expect(diagnosisInput(2)).toHaveValue("Gingivitis");
  expect(remarksInput()).toHaveValue("Review in 6 months");
  expect(radio("SDF", "Done")).toBeChecked();
  expect(screen.getByLabelText("SDF operator")).toHaveValue("Dr Tan");
  expect(screen.getByLabelText("SDF tooth no.")).toHaveValue("36, 46");
  await user.click(radio("Bleeding gums", "Yes"));

  await user.selectOptions(
    screen.getByRole("combobox", { name: /Choose visit/ }),
    olderDate,
  );
  expect(dentalQuery).toHaveBeenLastCalledWith({ visitId: older.id });
  expect(radio("Toothache", "No")).toBeChecked();
  expect(radio("Brushing frequency", "Once a day")).not.toBeChecked();
  expect(radio("Bleeding gums", "Yes")).not.toBeChecked();
  expect(otherHistoryInput()).toHaveValue("");
  expect(chiefComplaintInput()).toHaveValue("");
  expect(radio("Calculus", "Present")).not.toBeChecked();
  expect(screen.queryByLabelText("Diagnosis 1")).not.toBeInTheDocument();
  expect(remarksInput()).toHaveValue("");
  expect(radio("SDF", "Done")).not.toBeChecked();
  expect(screen.getByLabelText("SDF operator")).toHaveValue("");

  await user.selectOptions(
    screen.getByRole("combobox", { name: /Choose visit/ }),
    latestDate,
  );
  expect(radio("Toothache", "Yes")).toBeChecked();
  expect(radio("Bleeding gums", "Yes")).not.toBeChecked();
});

test("creates a record for a visit without one, sending unanswered fields as null", async () => {
  const user = userEvent.setup();
  render(
    <>
      <Toaster />
      <PatientDentalPage />
    </>,
  );

  await user.click(radio("Toothache", "Yes"));
  await user.click(radio("Brushing frequency", "More than twice a day"));
  await user.type(otherHistoryInput(), "  Braces  ");
  await user.type(chiefComplaintInput(), "  Bleeding when brushing  ");
  await user.click(radio("Lymphadenopathy", "Not assessed"));
  await user.click(radio("Caries", "Non-cavitated"));
  await user.click(radio("Calculus", "Present"));
  await user.click(radio("Mucosal lesions", "Absent"));
  await user.click(addDiagnosisButton());
  await user.type(diagnosisInput(1), "  Caries on 36  ");
  // A diagnosis textbox left blank is not saved.
  await user.click(addDiagnosisButton());
  await user.type(remarksInput(), "  Anxious patient  ");
  await user.click(radio("Fluoride", "Done"));
  await user.type(screen.getByLabelText("Fluoride operator"), "  Dr Lim ");
  await user.type(screen.getByLabelText("Fluoride tooth no."), "Full mouth");
  await user.click(radio("Scaling", "Not done"));
  await user.click(
    screen.getByRole("button", { name: "Save Dental Consultation" }),
  );

  expect(createMutate).toHaveBeenCalledWith({
    visitId: latest.id,
    previousDentalVisit: null,
    previousDentalTreatment: null,
    toothache: true,
    extraction: null,
    dentalTrauma: null,
    currentToothache: null,
    toothSensitivity: null,
    bleedingGums: null,
    brushingFrequency: "more than twice a day",
    fluorideToothpaste: null,
    sugarConsumption: null,
    otherDentalHistory: "Braces",
    chiefComplaint: "Bleeding when brushing",
    facialSymmetry: null,
    facialSwelling: null,
    lymphadenopathy: "not assessed",
    mouthOpening: null,
    oralHygiene: null,
    plaque: null,
    calculus: true,
    gingivalCondition: null,
    caries: "non-cavitated",
    missingTeeth: null,
    fracturedTeeth: null,
    mucosalLesions: false,
    malocclusion: null,
    diagnoses: ["Caries on 36"],
    fluorideStatus: "done",
    fluorideOperator: "Dr Lim",
    fluorideToothNumber: "Full mouth",
    sealantStatus: null,
    sealantOperator: null,
    sealantToothNumber: null,
    sdfStatus: null,
    sdfOperator: null,
    sdfToothNumber: null,
    scalingStatus: "not done",
    scalingOperator: null,
    scalingToothNumber: null,
    remarks: "Anxious patient",
    referredFor: null,
    referralPriority: null,
    referralNotes: null,
    recommendedFacility: null,
    mouthPhotoFileId: null,
  });
  expect(updateMutate).not.toHaveBeenCalled();

  const saved = dentalRecord({
    id: 5,
    visitId: latest.id,
    toothache: true,
    brushingFrequency: "more than twice a day",
    otherDentalHistory: "Braces",
    chiefComplaint: "Bleeding when brushing",
  });
  act(() => createOptions.onSuccess(saved));
  expect(setData).toHaveBeenCalledWith({ visitId: latest.id }, saved);
  expect(
    await screen.findByText("Dental consultation saved!"),
  ).toBeInTheDocument();

  // The form is clean again, so saving without edits sends nothing.
  await user.click(
    screen.getByRole("button", { name: "Save Dental Consultation" }),
  );
  expect(await screen.findByText("No form field changed!")).toBeInTheDocument();
  expect(createMutate).toHaveBeenCalledTimes(1);
});

test("after a CONFLICT on create, reloads the record and the next save updates it", async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <>
      <Toaster />
      <PatientDentalPage />
    </>,
  );

  await user.type(remarksInput(), "Anxious patient");
  await user.click(
    screen.getByRole("button", { name: "Save Dental Consultation" }),
  );
  expect(createMutate).toHaveBeenCalledTimes(1);

  // Someone else created this visit's record after the form loaded.
  act(() => createOptions.onError({ data: { code: "CONFLICT" } }));
  expect(invalidate).toHaveBeenCalledWith({ visitId: latest.id });
  expect(
    await screen.findByText(/Someone else saved a dental record/),
  ).toBeInTheDocument();

  // The refetch returns their record; what was typed here is kept.
  savedRecords = {
    [latest.id]: dentalRecord({ id: 9, visitId: latest.id, toothache: true }),
  };
  rerender(
    <>
      <Toaster />
      <PatientDentalPage />
    </>,
  );
  expect(remarksInput()).toHaveValue("Anxious patient");

  await user.click(
    screen.getByRole("button", { name: "Save Dental Consultation" }),
  );
  expect(updateMutate).toHaveBeenCalledWith(
    expect.objectContaining({ id: 9, remarks: "Anxious patient" }),
  );
  expect(createMutate).toHaveBeenCalledTimes(1);
});

test("shows the generic error for other create failures", async () => {
  render(
    <>
      <Toaster />
      <PatientDentalPage />
    </>,
  );

  act(() => createOptions.onError({ data: { code: "INTERNAL_SERVER_ERROR" } }));
  expect(
    await screen.findByText("Failed to save dental consultation."),
  ).toBeInTheDocument();
  expect(invalidate).not.toHaveBeenCalled();
});

test("updates the visit's existing record by id", async () => {
  const user = userEvent.setup();
  savedRecords = {
    [latest.id]: dentalRecord({
      id: 7,
      visitId: latest.id,
      toothache: true,
      chiefComplaint: "Toothache",
      diagnoses: diagnosisRows(7, ["Caries on 36", "Gingivitis"]),
      remarks: "Review in 6 months",
      sealantStatus: "done",
      sealantOperator: "Dr Tan",
    }),
  };
  render(<PatientDentalPage />);

  await user.click(radio("Toothache", "No"));
  await user.clear(chiefComplaintInput());
  await user.type(chiefComplaintInput(), "   ");
  await user.click(screen.getByRole("button", { name: "Remove diagnosis 1" }));
  await user.click(addDiagnosisButton());
  await user.type(diagnosisInput(2), "Calculus");
  await user.clear(remarksInput());
  await user.clear(screen.getByLabelText("Sealant operator"));
  await user.click(radio("Sealant", "Not done"));
  await user.click(
    screen.getByRole("button", { name: "Save Dental Consultation" }),
  );

  // A blank complaint is sent as null so it clears the saved value, and the
  // full diagnosis list is sent so it replaces the saved diagnoses.
  expect(updateMutate).toHaveBeenCalledWith(
    expect.objectContaining({
      id: 7,
      toothache: false,
      extraction: null,
      chiefComplaint: null,
      diagnoses: ["Gingivitis", "Calculus"],
      remarks: null,
      sealantStatus: "not done",
      sealantOperator: null,
    }),
  );
  expect(updateMutate.mock.calls[0][0]).not.toHaveProperty("visitId");
  expect(createMutate).not.toHaveBeenCalled();
});

test("Reset Form restores the last saved values", async () => {
  const user = userEvent.setup();
  savedRecords = {
    [latest.id]: dentalRecord({ id: 7, visitId: latest.id, toothache: true }),
  };
  render(<PatientDentalPage />);

  await user.click(radio("Toothache", "No"));
  await user.type(otherHistoryInput(), "Filling");
  await user.type(chiefComplaintInput(), "Swelling");
  await user.click(addDiagnosisButton());
  await user.type(remarksInput(), "Follow up");
  await user.click(radio("Scaling", "Done"));
  await user.type(screen.getByLabelText("Scaling operator"), "Dr Lim");
  await user.click(screen.getByRole("button", { name: "Reset Form" }));

  expect(radio("Toothache", "Yes")).toBeChecked();
  expect(otherHistoryInput()).toHaveValue("");
  expect(chiefComplaintInput()).toHaveValue("");
  expect(screen.queryByLabelText("Diagnosis 1")).not.toBeInTheDocument();
  expect(remarksInput()).toHaveValue("");
  expect(radio("Scaling", "Done")).not.toBeChecked();
  expect(screen.getByLabelText("Scaling operator")).toHaveValue("");
});

test("shows loading and error states for the visit's dental record", () => {
  dentalQuery.mockReturnValue({
    data: undefined,
    isLoading: true,
    isError: false,
  } as unknown as ReturnType<typeof dentalQuery>);
  const { unmount } = render(<PatientDentalPage />);
  expect(screen.getByText("Loading dental records...")).toBeInTheDocument();
  unmount();

  dentalQuery.mockReturnValue({
    data: undefined,
    isLoading: false,
    isError: true,
  } as unknown as ReturnType<typeof dentalQuery>);
  render(<PatientDentalPage />);
  expect(
    screen.getByText(/Unable to load dental records for this visit/),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Save Dental Consultation" }),
  ).not.toBeInTheDocument();
});

test("shows the saved mouth photo", () => {
  savedRecords = {
    [latest.id]: dentalRecord({
      id: 7,
      visitId: latest.id,
      mouthPhotoFileId: 3,
      mouthPhotoUrl: "https://bucket.s3.example.com/mouth.jpg",
    }),
  };
  render(<PatientDentalPage />);

  expect(screen.getByRole("img", { name: "Patient's mouth" })).toHaveAttribute(
    "src",
    "https://bucket.s3.example.com/mouth.jpg",
  );
  expect(
    screen.getByRole("button", { name: "Retake Photo" }),
  ).toBeInTheDocument();
});

test("says so when the saved photo's file was deleted", () => {
  savedRecords = {
    [latest.id]: dentalRecord({
      id: 7,
      visitId: latest.id,
      mouthPhotoFileId: 3,
      mouthPhotoUrl: null,
    }),
  };
  render(<PatientDentalPage />);

  expect(
    screen.getByText(/This photo is no longer available/),
  ).toBeInTheDocument();
});

test("a taken photo previews straight away and is linked on save", async () => {
  const user = userEvent.setup();
  savedRecords = {
    [latest.id]: dentalRecord({
      id: 7,
      visitId: latest.id,
      mouthPhotoFileId: null,
    }),
  };
  render(<PatientDentalPage />);

  expect(screen.getByText("No photo yet.")).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Upload Image" }),
  ).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Take Photo" }));
  await user.click(screen.getByRole("button", { name: "Fake capture" }));

  expect(screen.getByRole("img", { name: "Patient's mouth" })).toHaveAttribute(
    "src",
    CAPTURED,
  );
  expect(
    screen.getByText("Save the dental consultation to attach this photo."),
  ).toBeInTheDocument();

  await user.click(
    screen.getByRole("button", { name: "Save Dental Consultation" }),
  );
  expect(updateMutate).toHaveBeenCalledWith(
    expect.objectContaining({ id: 7, mouthPhotoFileId: 77 }),
  );
});

test("an uploaded image previews straight away and is linked on save", async () => {
  const user = userEvent.setup();
  savedRecords = {
    [latest.id]: dentalRecord({
      id: 7,
      visitId: latest.id,
      mouthPhotoFileId: null,
    }),
  };
  render(<PatientDentalPage />);

  await user.click(screen.getByRole("button", { name: "Upload Image" }));
  await user.click(screen.getByRole("button", { name: "Fake file upload" }));

  expect(screen.getByRole("img", { name: "Patient's mouth" })).toHaveAttribute(
    "src",
    UPLOADED,
  );
  expect(
    screen.getByText("Save the dental consultation to attach this photo."),
  ).toBeInTheDocument();

  await user.click(
    screen.getByRole("button", { name: "Save Dental Consultation" }),
  );
  expect(updateMutate).toHaveBeenCalledWith(
    expect.objectContaining({ id: 7, mouthPhotoFileId: 88 }),
  );
});

test("retaking a saved photo shows the new one and links it on save", async () => {
  const user = userEvent.setup();
  savedRecords = {
    [latest.id]: dentalRecord({
      id: 7,
      visitId: latest.id,
      mouthPhotoFileId: 3,
      mouthPhotoUrl: "https://bucket.s3.example.com/mouth.jpg",
    }),
  };
  render(<PatientDentalPage />);

  await user.click(screen.getByRole("button", { name: "Retake Photo" }));
  await user.click(screen.getByRole("button", { name: "Fake capture" }));

  expect(screen.getByRole("img", { name: "Patient's mouth" })).toHaveAttribute(
    "src",
    CAPTURED,
  );
  expect(
    screen.getByText("Save the dental consultation to attach this photo."),
  ).toBeInTheDocument();

  await user.click(
    screen.getByRole("button", { name: "Save Dental Consultation" }),
  );
  expect(updateMutate).toHaveBeenCalledWith(
    expect.objectContaining({ id: 7, mouthPhotoFileId: 77 }),
  );
});

test("renders the requested dental referral choices and saves all referral fields", async () => {
  const user = userEvent.setup();
  render(<PatientDentalPage />);
  const reason = await screen.findByRole("radiogroup", {
    name: "Referred for",
  });
  expect(
    within(reason)
      .getAllByRole("radio")
      .map((radio) => radio.getAttribute("value")),
  ).toEqual(["restorative", "extraction", "perio", "other", "not referred"]);
  const priority = screen.getByRole("radiogroup", { name: "Priority" });
  expect(
    within(priority)
      .getAllByRole("radio")
      .map((radio) => radio.getAttribute("value")),
  ).toEqual(["urgent", "early", "routine"]);
  const referralNotes = screen.getByLabelText("Referral notes");
  const recommendedFacility = screen.getByLabelText("Recommended facility");
  expect(referralNotes).toHaveAttribute(
    "placeholder",
    "e.g. Deep caries, needs restorative treatment",
  );
  expect(recommendedFacility).toHaveAttribute(
    "placeholder",
    "e.g. Provincial Dental Clinic",
  );
  await user.click(within(reason).getByLabelText("Extraction"));
  await user.click(within(priority).getByLabelText("Urgent"));
  await user.type(referralNotes, "Pain in lower molar");
  await user.type(recommendedFacility, "District hospital");
  await user.click(
    screen.getByRole("button", { name: "Save Dental Consultation" }),
  );
  expect(createMutate).toHaveBeenCalledWith(
    expect.objectContaining({
      visitId: latest.id,
      referredFor: "extraction",
      referralPriority: "urgent",
      referralNotes: "Pain in lower molar",
      recommendedFacility: "District hospital",
    }),
  );
});

test("loads saved referrals, resets edits, and allows explicit not referred and clearing notes", async () => {
  savedRecords[latest.id] = dentalRecord({
    id: 19,
    visitId: latest.id,
    referredFor: "perio",
    referralPriority: "early",
    referralNotes: "Gum disease",
    recommendedFacility: "Dental clinic",
  });
  const user = userEvent.setup();
  render(<PatientDentalPage />);
  const reason = await screen.findByRole("radiogroup", {
    name: "Referred for",
  });
  expect(within(reason).getByLabelText("Perio")).toBeChecked();
  expect(screen.getByLabelText("Early")).toBeChecked();
  expect(screen.getByLabelText("Referral notes")).toHaveValue("Gum disease");
  expect(screen.getByLabelText("Recommended facility")).toHaveValue(
    "Dental clinic",
  );
  await user.clear(screen.getByLabelText("Referral notes"));
  await user.click(screen.getByRole("button", { name: "Reset Form" }));
  expect(screen.getByLabelText("Referral notes")).toHaveValue("Gum disease");
  await user.click(within(reason).getByLabelText("Not referred"));
  await user.clear(screen.getByLabelText("Referral notes"));
  await user.clear(screen.getByLabelText("Recommended facility"));
  await user.click(
    screen.getByRole("button", { name: "Save Dental Consultation" }),
  );
  expect(updateMutate).toHaveBeenCalledWith(
    expect.objectContaining({
      id: 19,
      referredFor: "not referred",
      referralNotes: null,
      recommendedFacility: null,
    }),
  );
});

test("keeps dental referrals separate when switching visits", async () => {
  savedRecords[latest.id] = dentalRecord({
    id: 19,
    referredFor: "restorative",
    referralPriority: "routine",
    referralNotes: "Latest referral",
    recommendedFacility: "Hospital",
  });
  const user = userEvent.setup();
  render(<PatientDentalPage />);
  expect(await screen.findByLabelText("Referral notes")).toHaveValue(
    "Latest referral",
  );
  await user.selectOptions(
    screen.getByRole("combobox", { name: /Choose visit/ }),
    formatVisitDate(older.date),
  );
  expect(screen.getByLabelText("Referral notes")).toHaveValue("");
  expect(screen.getByLabelText("Recommended facility")).toHaveValue("");
  expect(
    within(screen.getByRole("radiogroup", { name: "Referred for" }))
      .getAllByRole("radio")
      .every((radio) => !(radio as HTMLInputElement).checked),
  ).toBe(true);
});
