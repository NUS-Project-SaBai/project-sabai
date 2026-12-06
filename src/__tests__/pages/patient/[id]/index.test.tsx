import PatientPage from "@/pages/patient/[id]";
import { trpc } from "@/utils/trpc";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRouter } from "next/router";

vi.mock("next/router", () => ({
  useRouter: vi.fn(),
}));

vi.mock("@/components/layouts/withDefaultLayout", () => ({
  default: (page: React.ReactNode) => page,
}));

vi.mock("@/components/PageTitle", () => ({
  default: ({ title }: { title: string }) => (
    <div data-testid="page-title">{title}</div>
  ),
}));

// Documents have their own tests and queries.
vi.mock("@/components/patient-documents/PatientDocuments", () => ({
  default: () => <button type="button">Documents</button>,
}));

// EditPatientForm has its own tests; these only cover opening and closing it.
vi.mock("@/components/patient/EditPatientForm", () => ({
  default: ({ onSuccess }: { onSuccess: () => void }) => (
    <div data-testid="edit-patient-form">
      <button onClick={onSuccess}>Mock successful save</button>
    </div>
  ),
}));

vi.mock("@/utils/trpc", () => ({
  trpc: {
    patientsRouter: {
      getById: { useQuery: vi.fn() },
    },
    visitsRouter: {
      getByPatientId: { useQuery: vi.fn() },
    },
  },
}));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockTrpc = trpc as any;
const mockUseRouter = useRouter as ReturnType<typeof vi.fn>;

const MOCK_PATIENT = {
  id: 1,
  name: "John Doe",
  identificationNumber: "ID001",
  contactNo: "08-1234-5678",
  gender: "male",
  dateOfBirth: new Date("1985-03-15"),
  drugAllergy: "Penicillin",
  hasPoorCard: true,
  hasBS2Card: false,
  hasSabaiCard: true,
  patientImageUrl: "https://example.com/patient-photo.jpg",
};

// Newest visit first, like the visits router returns them.
const MOCK_VISITS = [
  {
    id: 2,
    date: new Date("2024-07-01T09:00:00"),
    villageCodeName: "PC Village",
    villageCodeColor: "#ff0000",
  },
  {
    id: 1,
    date: new Date("2024-06-15T10:30:00"),
    villageCodeName: "Other Village",
    villageCodeColor: "#00ff00",
  },
];

// The banner renders each detail as <dt>{label}</dt><dd>{value}</dd>.
function detailValue(label: string) {
  const banner = screen.getByRole("region", { name: "Patient" });
  return within(banner).getByText(label, { selector: "dt" }).nextElementSibling;
}

function mockPatientQuery(result: object) {
  mockTrpc.patientsRouter.getById.useQuery.mockReturnValue(result);
}

function mockVisitsQuery(result: object) {
  mockTrpc.visitsRouter.getByPatientId.useQuery.mockReturnValue(result);
}

describe("PatientPage", () => {
  beforeEach(() => {
    mockUseRouter.mockReturnValue({ query: { id: "1" }, isReady: true });
    mockPatientQuery({
      data: MOCK_PATIENT,
      isLoading: false,
      isRefetching: false,
    });
    mockVisitsQuery({ data: [], isLoading: false });
  });

  test("shows the loading skeleton while the patient is loading", () => {
    mockPatientQuery({ data: undefined, isLoading: true, isRefetching: false });

    render(<PatientPage />);

    expect(
      screen.getByRole("status", { name: "Loading patient" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Patient not found")).not.toBeInTheDocument();
  });

  test("shows 'Patient not found' when the query returns no patient", () => {
    // The router answers null for an id with no patient.
    mockPatientQuery({
      data: null,
      isLoading: false,
      isRefetching: false,
    });

    render(<PatientPage />);

    // The page title repeats the text, so look for the heading.
    expect(
      screen.getByRole("heading", { name: "Patient not found" }),
    ).toBeInTheDocument();
    expect(screen.getByText("No patient exists for ID: 1")).toBeInTheDocument();
  });

  describe("a URL that is not a patient id", () => {
    test.each(["abc", "0", "-1", "12abc", "1e3", "1.5"])(
      "explains /patient/%s instead of loading forever",
      (id) => {
        mockUseRouter.mockReturnValue({ query: { id }, isReady: true });
        mockPatientQuery({ data: undefined, isLoading: true });

        render(<PatientPage />);

        expect(
          screen.getByRole("heading", { name: "Patient not found" }),
        ).toBeInTheDocument();
        expect(
          screen.getByText(
            new RegExp(`“${id.replace(".", "\\.")}” is not a patient ID`),
          ),
        ).toBeInTheDocument();
        expect(
          screen.queryByRole("status", { name: "Loading patient" }),
        ).not.toBeInTheDocument();
        // No request for some other patient ("12abc" is not patient 12).
        expect(
          mockTrpc.patientsRouter.getById.useQuery,
        ).toHaveBeenLastCalledWith(expect.anything(), { enabled: false });
      },
    );
  });

  test("tells a failed load apart from a missing patient", async () => {
    const refetch = vi.fn();
    mockPatientQuery({
      data: undefined,
      isLoading: false,
      isError: true,
      error: { data: { code: "INTERNAL_SERVER_ERROR" } },
      refetch,
    });

    render(<PatientPage />);

    expect(
      screen.getByRole("heading", { name: "Patient could not be loaded" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/No patient exists/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(refetch).toHaveBeenCalled();
  });

  test("keeps the record on screen when a refresh fails", () => {
    mockPatientQuery({
      data: MOCK_PATIENT,
      isLoading: false,
      isError: true,
      error: new Error("offline"),
    });

    render(<PatientPage />);

    expect(
      screen.getByRole("heading", { name: "John Doe" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Couldn.t refresh/)).toBeInTheDocument();
  });

  test("formats DOB and visit dates", () => {
    mockVisitsQuery({ data: MOCK_VISITS, isLoading: false });
    render(<PatientPage />);
    expect(detailValue("DOB")).toHaveTextContent("15/03/1985");
    expect(screen.getByText("01/07/2024")).toBeInTheDocument();
    expect(screen.getByText("15/06/2024")).toBeInTheDocument();
  });

  test("keeps visit date and time in the local timezone across a UTC boundary", () => {
    const previous = process.env.TZ;
    process.env.TZ = "Asia/Singapore";
    try {
      mockVisitsQuery({
        data: [{ ...MOCK_VISITS[0], date: new Date("2024-06-30T18:30:00Z") }],
        isLoading: false,
      });
      render(<PatientPage />);
      expect(screen.getByText("01/07/2024")).toBeInTheDocument();
      expect(
        // 18:30 UTC is 02:30 the next day in Singapore.
        screen.getByText("02:30"),
      ).toBeInTheDocument();
    } finally {
      if (previous === undefined) delete process.env.TZ;
      else process.env.TZ = previous;
    }
  });

  test("renders visits when the runtime reports an unrecognized timezone", () => {
    const original = Intl.DateTimeFormat.prototype.resolvedOptions;
    const spy = vi
      .spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions")
      .mockImplementation(function (this: Intl.DateTimeFormat) {
        return { ...original.call(this), timeZone: "Etc/Unknown" };
      });
    try {
      mockVisitsQuery({ data: MOCK_VISITS, isLoading: false });
      render(<PatientPage />);
      expect(screen.getByText("01/07/2024")).toBeInTheDocument();
    } finally {
      spy.mockRestore();
    }
  });

  describe("patient details", () => {
    test("does not include the patient's name in the document title", () => {
      render(<PatientPage />);

      expect(screen.getByTestId("page-title")).toHaveTextContent(/^Patient$/);
    });

    test("shows the patient's name and photo", () => {
      render(<PatientPage />);

      expect(
        screen.getByRole("heading", { name: "John Doe" }),
      ).toBeInTheDocument();
      expect(
        document.querySelector(
          'img[src="https://example.com/patient-photo.jpg"]',
        ),
      ).toBeInTheDocument();
    });

    test("zero-pads the patient ID to 4 digits", () => {
      render(<PatientPage />);

      expect(detailValue("ID")).toHaveTextContent(/^0001$/);
    });

    test("prefixes the ID with the latest visit's village code", () => {
      mockVisitsQuery({
        data: [{ ...MOCK_VISITS[0], villageCode: "PC" }],
        isLoading: false,
      });
      render(<PatientPage />);

      expect(detailValue("ID")).toHaveTextContent(/^PC0001$/);
    });

    test("shows age and sex, ID number and phone", () => {
      render(<PatientPage />);

      const banner = screen.getByRole("region", { name: "Patient" });
      expect(within(banner).getByText(/^\d+ y/)).toHaveTextContent(/male/);
      expect(detailValue("ID no.")).toHaveTextContent("ID001");
      expect(detailValue("Phone")).toHaveTextContent("08-1234-5678");
    });

    test("lists only the cards the patient holds", () => {
      render(<PatientPage />);

      // MOCK_PATIENT: POOR card yes, BS2 card no, Sabai card yes
      expect(detailValue("Cards")).toHaveTextContent(/^POOR, Sabai$/);
    });

    test("leaves out the cards line when the patient has none", () => {
      mockPatientQuery({
        data: {
          ...MOCK_PATIENT,
          hasPoorCard: false,
          hasBS2Card: false,
          hasSabaiCard: false,
        },
        isLoading: false,
        isRefetching: false,
      });

      render(<PatientPage />);

      expect(screen.queryByText("Cards")).not.toBeInTheDocument();
    });

    test("shows the drug allergy band", () => {
      render(<PatientPage />);

      const band = screen.getByRole("group", { name: "Drug allergy" });
      expect(band).toHaveTextContent("Penicillin");
    });

    test("links to every station for this patient", () => {
      render(<PatientPage />);

      const stations = screen.getByRole("navigation", { name: "Stations" });
      expect(
        within(stations)
          .getAllByRole("link")
          .map((link) => link.getAttribute("href")),
      ).toEqual([
        "/vitals/1",
        "/vision/update-vision/1",
        "/consults/1",
        "/dental/1",
      ]);
    });

    test("does not show the raw patient image URL", () => {
      render(<PatientPage />);

      expect(screen.queryByText("Patient Image URL")).not.toBeInTheDocument();
      expect(
        screen.queryByText(MOCK_PATIENT.patientImageUrl),
      ).not.toBeInTheDocument();
    });
  });

  describe("edit patient modal", () => {
    async function openEditModal() {
      const user = userEvent.setup();
      render(<PatientPage />);

      await user.click(
        screen.getByRole("button", { name: "Edit Patient Details" }),
      );

      // Modal calls showModal() inside requestAnimationFrame, so wait for it.
      const dialog = await screen.findByRole("dialog");
      return { user, dialog };
    }

    test("is closed until 'Edit Patient Details' is clicked", () => {
      render(<PatientPage />);

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.queryByTestId("edit-patient-form")).not.toBeInTheDocument();
    });

    test("opens the edit form when 'Edit Patient Details' is clicked", async () => {
      const { dialog } = await openEditModal();

      expect(
        within(dialog).getByRole("heading", { name: "Edit Patient Details" }),
      ).toBeInTheDocument();
      expect(within(dialog).getByTestId("edit-patient-form")).toBeVisible();
    });

    test("closes when the Close button is clicked", async () => {
      const { user, dialog } = await openEditModal();

      await user.click(within(dialog).getByRole("button", { name: "Close" }));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    test("closes after the form reports a successful save", async () => {
      const { user, dialog } = await openEditModal();

      await user.click(
        within(dialog).getByRole("button", { name: "Mock successful save" }),
      );

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  describe("visit history", () => {
    test("shows a loading message while visits are loading", () => {
      mockVisitsQuery({ data: undefined, isLoading: true });

      render(<PatientPage />);

      expect(screen.getByText("Loading visits...")).toBeInTheDocument();
    });

    test("tells a failed visits load apart from no visits", () => {
      mockVisitsQuery({ data: undefined, isLoading: false, isError: true });

      render(<PatientPage />);

      expect(
        screen.getByText("Visits could not be loaded."),
      ).toBeInTheDocument();
      expect(
        screen.queryByText("No visits recorded for this patient."),
      ).not.toBeInTheDocument();
    });

    test("shows an empty message when the patient has no visits", () => {
      render(<PatientPage />);

      expect(
        screen.getByText("No visits recorded for this patient."),
      ).toBeInTheDocument();
    });

    test("lists each visit, numbered from oldest to newest", () => {
      mockVisitsQuery({ data: MOCK_VISITS, isLoading: false });

      render(<PatientPage />);

      // Visits are listed newest first, but numbered oldest = #1.
      expect(screen.getByText("Visit #2")).toBeInTheDocument();
      expect(screen.getByText("Visit #1")).toBeInTheDocument();
      expect(screen.getByText("PC Village")).toBeInTheDocument();
      expect(screen.getByText("Other Village")).toBeInTheDocument();
    });
  });
});
