import PatientVitalsPage from "@/pages/vitals/[id]";
import { trpc } from "@/utils/trpc";
import { Toaster, toast } from "react-hot-toast";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assertLoadingSpinner } from "@/__tests__/utils/helper-functions";
import { useRouter } from "next/router";

vi.mock("next/router", () => ({
  useRouter: vi.fn(),
}));

vi.mock("@/components/layouts/withDefaultLayout", () => ({
  default: (page: React.ReactNode) => page,
}));

vi.mock("@/components/layouts/PatientTopMenuLayout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/utils/trpc", () => ({
  trpc: {
    useUtils: vi.fn(() => ({
      vitalsRouter: {
        getByVisitId: { invalidate: vi.fn(), setData: vi.fn() },
      },
    })),
    patientsRouter: {
      getById: { useQuery: vi.fn() },
    },
    visitsRouter: {
      getByPatientId: { useQuery: vi.fn() },
    },
    vitalsRouter: {
      getByVisitId: { useQuery: vi.fn() },
      create: { useMutation: vi.fn() },
      updateByVisitId: { useMutation: vi.fn() },
    },
  },
}));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockTrpc = trpc as any;
const mockUseRouter = useRouter as ReturnType<typeof vi.fn>;

const MOCK_PATIENT = {
  id: 1,
  name: "John Doe",
  dateOfBirth: new Date("2010-01-01"),
  gender: "male" as const,
  patientImageUrl: "https://example.com/patient-photo.jpg",
};

// Single visit to trigger the auto-select useEffect, so VitalsForm render without needing dropdown interaction
const MOCK_VISITS = [
  { id: 10, date: new Date("2024-06-15T10:30:00"), patientId: 1 },
];
const MOCK_VITALS = {
  visitId: 10,
  height: "170",
  weight: "65",
  temperature: "37.0",
  systolic: 120,
  diastolic: 80,
  heartRate: 72,
  hemocueCount: "14",
  diabetesMellitus: true,
  urineTest: "Clear",
  bloodGlucoseNonFasting: "5.5",
  bloodGlucoseFasting: "4.8",
  hba1c: "5.2",
  others: "No issues",
};

function renderPage() {
  return render(
    <>
      <Toaster />
      <PatientVitalsPage />
    </>,
  );
}

describe("VitalsForm", () => {
  beforeEach(() => {
    toast.remove();

    mockUseRouter.mockReturnValue({ query: { id: "1" }, isReady: true });

    // Set up patient and a single visit so VitalsForm auto-renders
    mockTrpc.patientsRouter.getById.useQuery.mockReturnValue({
      data: MOCK_PATIENT,
      isLoading: false,
    });
    mockTrpc.visitsRouter.getByPatientId.useQuery.mockReturnValue({
      data: MOCK_VISITS,
      isLoading: false,
    });

    mockTrpc.vitalsRouter.create.useMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });
    mockTrpc.vitalsRouter.updateByVisitId.useMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });
  });

  test("shows the patient's photo in the page heading", async () => {
    mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: null,
      isLoading: false,
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getByRole("img", { name: "John Doe" })).toHaveAttribute(
        "src",
        "https://example.com/patient-photo.jpg",
      );
    });
  });

  test("renders loading spinner while vitals data is loading", async () => {
    mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: null,
      isLoading: true,
    });

    renderPage();

    await waitFor(() => {
      assertLoadingSpinner("Loading Vitals");
    });
  });

  test("renders all form fields when no existing vitals", async () => {
    mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: null,
      isLoading: false,
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getByText("Height (cm)")).toBeInTheDocument();
      expect(screen.getByText("Weight (kg)")).toBeInTheDocument();
      expect(screen.getByText("Body Temperature (°C)")).toBeInTheDocument();
      expect(screen.getByText("Heart Rate (BPM)")).toBeInTheDocument();
      expect(
        screen.getByText("Diabetes Mellitus History Status Flag"),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Save Records" }),
      ).toBeInTheDocument();
    });
  });

  test("pre-fills form with existing vitals data", async () => {
    mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: MOCK_VITALS,
      isLoading: false,
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getByDisplayValue(MOCK_VITALS.height)).toBeInTheDocument();
      expect(screen.getByDisplayValue(MOCK_VITALS.weight)).toBeInTheDocument();
      expect(
        screen.getByDisplayValue(MOCK_VITALS.temperature),
      ).toBeInTheDocument();
    });
  });

  test("shows success toast when vitals are saved", async () => {
    const user = userEvent.setup();
    mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: null,
      isLoading: false,
    });
    // useMutation receives onSuccess at setup time, so capture it via mockImplementation
    mockTrpc.vitalsRouter.create.useMutation.mockImplementation(
      ({ onSuccess }: { onSuccess: () => void }) => ({
        mutate: vi.fn(() => onSuccess()),
        isPending: false,
      }),
    );

    renderPage();

    await waitFor(() => {
      expect(screen.getByLabelText("Height (cm)")).toBeInTheDocument();
    });

    // Dirty the form so isDirty guard doesn't block submission, value here to be different from what is in MOCK_VITALS
    await user.type(screen.getByLabelText("Height (cm)"), "171");
    await user.click(screen.getByRole("button", { name: "Save Records" }));

    await waitFor(() => {
      const toast = screen.getByRole("status");
      expect(toast).toBeInTheDocument();
      expect(toast.textContent).toBe("Vitals saved successfully!");
    });
  });

  test("clears a previously-saved field by sending null on update", async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();
    mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: MOCK_VITALS,
      isLoading: false,
    });
    mockTrpc.vitalsRouter.updateByVisitId.useMutation.mockReturnValue({
      mutate,
      isPending: false,
    });

    renderPage();

    const tempInput = await screen.findByDisplayValue(MOCK_VITALS.temperature);
    await user.clear(tempInput);

    fireEvent.submit(tempInput.closest("form")!);

    // A cleared field must persist as null (explicit NULL), not be dropped.
    await waitFor(() => {
      expect(mutate).toHaveBeenCalledWith(
        expect.objectContaining({ temperature: null }),
      );
    });
  });

  test("blocks submission and shows an inline error for out-of-range values", async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();
    mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: null,
      isLoading: false,
    });
    mockTrpc.vitalsRouter.create.useMutation.mockReturnValue({
      mutate,
      isPending: false,
    });

    renderPage();

    const heightInput = await screen.findByLabelText("Height (cm)");
    await user.type(heightInput, "1700");
    fireEvent.submit(heightInput.closest("form")!);

    expect(
      await screen.findByText("Height must be at most 999.99"),
    ).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });

  test("sends parsed values, keeping an explicit 0 as 0", async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();
    mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: null,
      isLoading: false,
    });
    mockTrpc.vitalsRouter.create.useMutation.mockReturnValue({
      mutate,
      isPending: false,
    });

    renderPage();

    const heightInput = await screen.findByLabelText("Height (cm)");
    await user.type(heightInput, "170.5");
    await user.type(screen.getByLabelText("Heart Rate (BPM)"), "0");
    fireEvent.submit(heightInput.closest("form")!);

    await waitFor(() => {
      expect(mutate).toHaveBeenCalledWith(
        expect.objectContaining({
          visitId: 10,
          height: "170.5",
          heartRate: 0,
          weight: null,
        }),
      );
    });
  });

  test("shows info toast when submitting without changing any field", async () => {
    const user = userEvent.setup();
    mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: null,
      isLoading: false,
    });

    renderPage();

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Save Records" }),
      ).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: "Save Records" }));

    await waitFor(() => {
      const toast = screen.getByRole("status");
      expect(toast).toBeInTheDocument();
      expect(toast.textContent).toBe("No form field changed!");
    });
  });

  test.each([
    ["110", "70"],
    ["110", ""],
    ["150", ""],
    ["", "100"],
    ["", ""],
  ])(
    "shows no warning symbol for normal or incomplete readings",
    async (systolic, diastolic) => {
      const user = userEvent.setup();

      mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
        data: null,
        isLoading: false,
      });

      renderPage();

      const systolicInput = await screen.findByLabelText(
        "Systolic Blood Pressure (mmHg)",
      );
      const diastolicInput = await screen.findByLabelText(
        "Diastolic Blood Pressure (mmHg)",
      );

      if (systolic !== "") await user.type(systolicInput, systolic);
      if (diastolic !== "") await user.type(diastolicInput, diastolic);

      expect(screen.queryByText("Pre-HTN")).not.toBeInTheDocument();
      expect(screen.queryByText("HTN")).not.toBeInTheDocument();
      expect(screen.queryByText("Hypotension")).not.toBeInTheDocument();
    },
  );

  test.each([
    ["90", "70"],
    ["100", "60"],
    ["85", "55"],
  ])("shows Hypotension warning symbol", async (systolic, diastolic) => {
    const user = userEvent.setup();

    mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: null,
      isLoading: false,
    });

    renderPage();

    await user.type(
      await screen.findByLabelText("Systolic Blood Pressure (mmHg)"),
      systolic,
    );
    await user.type(
      await screen.findByLabelText("Diastolic Blood Pressure (mmHg)"),
      diastolic,
    );

    expect(await screen.findByText("Hypotension")).toBeInTheDocument();
  });

  test("shows Fever warning when temperature is above 37.5", async () => {
    const user = userEvent.setup();

    mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: null,
      isLoading: false,
    });

    renderPage();

    await user.type(
      await screen.findByLabelText("Body Temperature (°C)"),
      "37.6",
    );

    expect(await screen.findByText("Fever")).toBeInTheDocument();
  });

  test.each([
    ["130", "80"],
    ["120", "85"],
    ["135", "75"],
  ])("shows Pre-HTN warning symbol", async (systolic, diastolic) => {
    const user = userEvent.setup();

    mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: null,
      isLoading: false,
    });

    renderPage();

    await user.type(
      await screen.findByLabelText("Systolic Blood Pressure (mmHg)"),
      systolic,
    );
    await user.type(
      await screen.findByLabelText("Diastolic Blood Pressure (mmHg)"),
      diastolic,
    );

    expect(await screen.findByText("Pre-HTN")).toBeInTheDocument();
  });

  test.each([
    ["140", "90"],
    ["150", "80"],
    ["135", "100"],
  ])("shows HTN warning symbol", async (systolic, diastolic) => {
    const user = userEvent.setup();

    mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: null,
      isLoading: false,
    });

    renderPage();

    await user.type(
      await screen.findByLabelText("Systolic Blood Pressure (mmHg)"),
      systolic,
    );
    await user.type(
      await screen.findByLabelText("Diastolic Blood Pressure (mmHg)"),
      diastolic,
    );

    expect(await screen.findByText("HTN")).toBeInTheDocument();
  });
});
