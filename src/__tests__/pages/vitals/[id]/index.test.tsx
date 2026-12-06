import PatientVitalsPage from "@/pages/vitals/[id]";
import { trpc } from "@/utils/trpc";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  assertLoadingSpinner,
  getToast,
} from "@/__tests__/utils/helper-functions";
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

const MOCK_PATIENT = { id: 1, name: "John Doe" };

// A single visit is auto-selected, so the form renders without picking one.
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
    toast.dismiss();

    mockUseRouter.mockReturnValue({ query: { id: "1" }, isReady: true });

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

  test("renders loading spinner while vitals data is loading", async () => {
    mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: undefined,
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
      // Units are drawn inside the inputs and read as part of the label.
      expect(screen.getByLabelText("Height (cm)")).toBeInTheDocument();
      expect(screen.getByLabelText("Weight (kg)")).toBeInTheDocument();
      expect(screen.getByLabelText("Temperature (°C)")).toBeInTheDocument();
      expect(screen.getByLabelText("Heart rate (bpm)")).toBeInTheDocument();
      expect(
        screen.getByRole("radiogroup", {
          name: "History of diabetes mellitus",
        }),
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

    // Saving an unchanged form is blocked, so make it dirty first.
    await user.type(screen.getByLabelText("Height (cm)"), "171");
    await user.click(screen.getByRole("button", { name: "Save Records" }));

    await waitFor(() => {
      const toast = getToast();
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

    // A cleared field is sent as null, not dropped.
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
    await user.type(screen.getByLabelText("Heart rate (bpm)"), "0");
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
      const toast = getToast();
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

      const systolicInput = await screen.findByLabelText("Systolic BP (mmHg)");
      const diastolicInput = await screen.findByLabelText(
        "Diastolic BP (mmHg)",
      );

      if (systolic !== "") await user.type(systolicInput, systolic);
      if (diastolic !== "") await user.type(diastolicInput, diastolic);

      expect(screen.queryByText("Pre-HTN")).not.toBeInTheDocument();
      expect(screen.queryByText("HTN")).not.toBeInTheDocument();
    },
  );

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
      await screen.findByLabelText("Systolic BP (mmHg)"),
      systolic,
    );
    await user.type(
      await screen.findByLabelText("Diastolic BP (mmHg)"),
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
      await screen.findByLabelText("Systolic BP (mmHg)"),
      systolic,
    );
    await user.type(
      await screen.findByLabelText("Diastolic BP (mmHg)"),
      diastolic,
    );

    expect(await screen.findByText("HTN")).toBeInTheDocument();
  });
  describe("growth chart", () => {
    // 10 years old at the visit (2024-06-15): inside the chart's 2-18 range.
    const CHILD = {
      ...MOCK_PATIENT,
      gender: "male",
      dateOfBirth: new Date("2014-06-01"),
    };

    test("is open for a child and plots the typed height and weight", async () => {
      const user = userEvent.setup();
      mockTrpc.patientsRouter.getById.useQuery.mockReturnValue({
        data: CHILD,
        isLoading: false,
      });
      mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
        data: null,
        isLoading: false,
      });

      renderPage();

      const panel = await screen.findByRole("region", {
        name: "Growth Charts",
      });
      expect(panel).toHaveTextContent(
        "Enter height and weight to plot the growth chart.",
      );
      await user.type(screen.getByLabelText("Height (cm)"), "138");
      await user.type(screen.getByLabelText("Weight (kg)"), "32");
      expect(
        screen.getByRole("img", {
          name: "Growth chart: 138 cm and 32 kg at age 10",
        }),
      ).toBeVisible();
    });

    test("says when the values are below the chart's axes", async () => {
      const user = userEvent.setup();
      mockTrpc.patientsRouter.getById.useQuery.mockReturnValue({
        data: CHILD,
        isLoading: false,
      });
      mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
        data: null,
        isLoading: false,
      });

      renderPage();

      await user.type(await screen.findByLabelText("Height (cm)"), "70");
      await user.type(screen.getByLabelText("Weight (kg)"), "8");
      expect(
        screen.getByText(/Growth chart only plots heights from 80 cm/),
      ).toBeInTheDocument();
    });

    test("is not shown for an adult", async () => {
      mockTrpc.patientsRouter.getById.useQuery.mockReturnValue({
        data: { ...CHILD, dateOfBirth: new Date("1990-01-01") },
        isLoading: false,
      });
      mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
        data: null,
        isLoading: false,
      });

      renderPage();

      await screen.findByLabelText("Height (cm)");
      expect(
        screen.queryByRole("region", { name: "Growth Charts" }),
      ).not.toBeInTheDocument();
    });
  });

  test("shows BMI from the typed height and weight", async () => {
    const user = userEvent.setup();
    mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: null,
      isLoading: false,
    });

    renderPage();

    const bmi = await screen.findByLabelText("BMI");
    expect(bmi).toHaveTextContent("–");
    await user.type(screen.getByLabelText("Height (cm)"), "170");
    await user.type(screen.getByLabelText("Weight (kg)"), "65");
    expect(bmi).toHaveTextContent("22.49");
  });

  test("collapses empty optional notes and opens ones that hold text", async () => {
    mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: { ...MOCK_VITALS, urineTest: "" },
      isLoading: false,
    });

    renderPage();

    const urinalysis = await screen.findByRole("button", {
      name: "Urinalysis",
    });
    expect(urinalysis).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.getByRole("button", { name: "Additional Remarks" }),
    ).toHaveAttribute("aria-expanded", "true");
    // Collapsed panels stay mounted, so their fields keep typed input.
    expect(
      screen.getByLabelText(/Urinalysis \(leukocytes/, {
        selector: "textarea",
      }),
    ).not.toBeVisible();
    expect(screen.getByText("No issues", { selector: "span" })).toBeVisible();
  });

  test("choosing the selected diabetes answer again clears it", async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();
    mockTrpc.vitalsRouter.updateByVisitId.useMutation.mockReturnValue({
      mutate,
      isPending: false,
    });
    mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: MOCK_VITALS,
      isLoading: false,
    });

    renderPage();

    const yes = await screen.findByRole("radio", { name: "Yes" });
    expect(yes).toBeChecked();
    await user.click(yes);
    expect(yes).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "No" })).not.toBeChecked();

    await user.click(screen.getByRole("button", { name: "Save Records" }));
    await waitFor(() =>
      expect(mutate).toHaveBeenCalledWith(
        expect.objectContaining({ diabetesMellitus: null }),
      ),
    );
  });
  describe("save cycle", () => {
    type Options = {
      onSuccess: (saved: unknown) => void;
      onError: (error: unknown) => void;
    };
    let createOptions: Options;
    let createMutate: ReturnType<typeof vi.fn>;
    let updateMutate: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      createMutate = vi.fn();
      updateMutate = vi.fn();
      mockTrpc.vitalsRouter.updateByVisitId.useMutation.mockReturnValue({
        mutate: updateMutate,
        isPending: false,
      });
      mockTrpc.vitalsRouter.create.useMutation.mockImplementation(
        (options: Options) => {
          createOptions = options;
          return { mutate: createMutate, isPending: false };
        },
      );
      mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
        data: null,
        isLoading: false,
      });
    });

    test("a second Ctrl+S while saving does not create a second record", async () => {
      const user = userEvent.setup();
      renderPage();

      await user.type(await screen.findByLabelText("Height (cm)"), "170");
      await user.keyboard("{Control>}s{/Control}");
      await waitFor(() => expect(createMutate).toHaveBeenCalledTimes(1));
      await user.keyboard("{Control>}s{/Control}");
      await user.click(screen.getByRole("button", { name: "Save Records" }));

      expect(createMutate).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Saving…")).toBeInTheDocument();
    });

    test("keeps what was typed while the save was in flight", async () => {
      const user = userEvent.setup();
      renderPage();

      await user.type(await screen.findByLabelText("Height (cm)"), "170");
      await user.click(screen.getByRole("button", { name: "Save Records" }));
      await waitFor(() => expect(createMutate).toHaveBeenCalledTimes(1));
      // Typed after pressing Save, before the server answered.
      await user.type(screen.getByLabelText("Weight (kg)"), "65");

      act(() =>
        createOptions.onSuccess({
          ...MOCK_VITALS,
          height: "170",
          weight: null,
        }),
      );

      // The weight typed during the save is kept, and still unsaved.
      expect(screen.getByLabelText("Weight (kg)")).toHaveDisplayValue("65");
      expect(screen.getByText("Unsaved changes")).toBeInTheDocument();

      // The record now exists, so the next save updates it with the weight.
      await user.click(screen.getByRole("button", { name: "Save Records" }));
      await waitFor(() =>
        expect(updateMutate).toHaveBeenCalledWith(
          expect.objectContaining({ height: "170", weight: "65" }),
        ),
      );
      expect(createMutate).toHaveBeenCalledTimes(1);
    });

    test("a failed save stays visible and the next save updates a record created elsewhere", async () => {
      const user = userEvent.setup();
      const invalidate = vi.fn();
      mockTrpc.useUtils.mockReturnValue({
        vitalsRouter: { getByVisitId: { invalidate, setData: vi.fn() } },
      });
      renderPage();

      await user.type(await screen.findByLabelText("Height (cm)"), "170");
      await user.click(screen.getByRole("button", { name: "Save Records" }));
      act(() => createOptions.onError(new Error("duplicate key")));

      expect(screen.getByText(/^Not saved/)).toBeInTheDocument();
      // Someone else may have created the record: reload it.
      expect(invalidate).toHaveBeenCalledWith({ visitId: 10 });
      expect(
        screen.getByRole("button", { name: "Save Records" }),
      ).toBeEnabled();
    });
  });

  test("shows a load error with retry instead of a blank create form", async () => {
    const refetch = vi.fn();
    mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch,
    });
    const user = userEvent.setup();
    renderPage();

    expect(
      await screen.findByText(/Vitals for this visit could not be loaded/),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Height (cm)")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(refetch).toHaveBeenCalled();
  });

  test("putting a value back makes the form clean again", async () => {
    const user = userEvent.setup();
    mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: MOCK_VITALS,
      isLoading: false,
    });
    renderPage();

    // Typed digits are text; the saved heart rate is a number.
    const heartRate = await screen.findByLabelText("Heart rate (bpm)");
    await user.clear(heartRate);
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
    await user.type(heartRate, "72");
    expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save Records" }));
    expect(
      await screen.findByText("No form field changed!"),
    ).toBeInTheDocument();
  });
});
