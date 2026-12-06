import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { trpc } from "@/utils/trpc";
import {
  assertBreadcrumbs,
  assertLoadingSpinner,
} from "@/__tests__/utils/helper-functions";
import { Toaster, toast } from "react-hot-toast";
import ScanFacePage from "@/pages/scan-face";
import Webcam from "react-webcam";
import {
  VillageCodeProvider,
  useVillageCode,
} from "@/lib/context/VillageCodeContext";

// Mock VillageCodeContext so selectedVillageCodeId can be controlled per-test
vi.mock("@/lib/context/VillageCodeContext", () => ({
  VillageCodeProvider: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  useVillageCode: vi.fn(() => ({
    selectedVillageCodeId: null,
    setSelectedVillageCodeId: vi.fn(),
    villageCodes: [],
    isLoading: false,
    isError: false,
    error: null,
  })),
}));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockUseVillageCode = useVillageCode as any;

vi.mock("@/utils/trpc", () => ({
  trpc: {
    useUtils: vi.fn(() => ({
      patientsRouter: {
        invalidate: vi.fn(),
      },
      visitsRouter: { invalidate: vi.fn() },
    })),
    patientsRouter: {
      create: {
        useMutation: vi.fn(),
      },
      searchPatientsByPicture: {
        useMutation: vi.fn(),
      },
      listWithLatestVisit: {
        useQuery: vi.fn(),
      },
      updateFace: {
        useMutation: vi.fn(),
      },
    },
    visitsRouter: {
      create: {
        useMutation: vi.fn(),
      },
    },
    villageCodesRouter: {
      list: {
        useQuery: vi.fn(),
      },
    },
  },
}));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockTrpc = trpc as any;

// Radix Select observes layout and captures pointers; jsdom lacks the APIs.
beforeAll(() => {
  Object.defineProperty(window, "ResizeObserver", {
    writable: true,
    value: class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  });
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  window.HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
  window.HTMLElement.prototype.releasePointerCapture = vi.fn();
  // jsdom has no camera API, which the webcam reports as an error; a camera
  // that never answers keeps it live.
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: () => new Promise(() => {}) },
  });
});

async function selectMaleGender(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("combobox", { name: /Gender/ }));
  await user.click(await screen.findByRole("option", { name: "Male" }));
}

// jsdom has no live video feed, so stub the captured image.
Webcam.prototype.getScreenshot = () =>
  "data:image/jpeg;base64,mock-string-data";

type MutationOptions = {
  onSuccess?: (data?: unknown, variables?: unknown) => void;
  onError?: (error: unknown) => void;
};

/**
 * Mocks a tRPC mutation hook. Outcomes go through the options given to the
 * hook (`useMutation({ onSuccess })`), as the screens rely on them.
 */
function mockMutation(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  hook: any,
  answer?: (input: unknown, options: MutationOptions) => void,
  extra: Record<string, unknown> = {},
) {
  const mutate = vi.fn();
  hook.mockImplementation((options: MutationOptions = {}) => {
    mutate.mockImplementation((input: unknown) => answer?.(input, options));
    return { mutate, isPending: false, ...extra };
  });
  return mutate;
}

describe("ScanFacePage", () => {
  beforeEach(() => {
    toast.dismissAll();

    mockTrpc.useUtils.mockImplementation(() => ({
      patientsRouter: { invalidate: vi.fn() },
      visitsRouter: {
        invalidate: vi.fn(),
        hasRecentVisit: {
          fetch: vi.fn().mockResolvedValue({
            hasRecentVisit: false,
            existingVisitDate: null,
          }),
        },
      },
    }));
    mockUseVillageCode.mockReturnValue({
      selectedVillageCodeId: null,
      setSelectedVillageCodeId: vi.fn(),
      villageCodes: [],
      isLoading: false,
      isError: false,
      error: null,
    });
    mockTrpc.patientsRouter.create.useMutation.mockReturnValue({
      mutate: vi.fn(),
    });
    mockTrpc.patientsRouter.listWithLatestVisit.useQuery.mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
    });
    mockTrpc.patientsRouter.updateFace.useMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });
    mockTrpc.visitsRouter.create.useMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });
    mockTrpc.villageCodesRouter.list.useQuery.mockReturnValue({
      data: [],
      isLoading: false,
    });
    mockTrpc.patientsRouter.searchPatientsByPicture.useMutation.mockReturnValue(
      {
        mutate: vi.fn(),
        isIdle: false,
        isPending: false,
        isError: false,
        data: [],
      },
    );
  });

  it("renders page title", () => {
    // Given: the page is rendered
    render(<ScanFacePage />);

    // Then: the heading "Scan Face" is visible
    expect(
      screen.getByRole("heading", { name: "Scan Face" }),
    ).toBeInTheDocument();
  });

  it("renders breadcrumbs", () => {
    // Given: the page is rendered
    render(<ScanFacePage />);

    // Then: breadcrumbs show Home and Scan Face
    assertBreadcrumbs(["Home", "Scan Face"]);
  });

  it("displays a webcam and a capture button upon entering the page", async () => {
    // Given: the page is rendered
    render(<ScanFacePage />);

    // Then: the webcam and capture button are visible
    expect(document.getElementById("webcam")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Capture" })).toBeInTheDocument();
  });

  it("switches between the back and front cameras", async () => {
    const user = userEvent.setup();
    render(<ScanFacePage />);

    const switchButton = screen.getByRole("button", { name: "Switch camera" });
    expect(switchButton).toHaveAttribute("title", "Switch to the front camera");
    await user.click(switchButton);
    expect(switchButton).toHaveAttribute("title", "Switch to the back camera");
  });

  it("changes the button from 'Capture' to 'Retake Photo' when button is clicked", async () => {
    const user = userEvent.setup();

    // Given: the page is rendered with the webcam visible
    render(<ScanFacePage />);

    // When: the capture button is clicked
    await user.click(screen.getByRole("button", { name: "Capture" }));

    // Then: the button changes to "Retake Photo"
    const retakeButton = await screen.findByRole("button", {
      name: "Retake Photo",
    });
    expect(retakeButton).toBeInTheDocument();
  });

  it("displays a loading spinner while locating face matches", async () => {
    const user = userEvent.setup();

    // Given: the face search mutation is in a pending state
    mockTrpc.patientsRouter.searchPatientsByPicture.useMutation.mockReturnValue(
      {
        data: undefined,
        isPending: true,
        mutate: vi.fn(),
      },
    );

    render(<ScanFacePage />);

    // When: the capture button is clicked
    await user.click(screen.getByRole("button", { name: "Capture" }));

    // Then: a loading spinner is displayed
    await waitFor(() => {
      assertLoadingSpinner("Finding face matches...");
    });
  });

  it("displays a message that there is no matching patients, and a button to register new patients if no matching patients", async () => {
    const user = userEvent.setup();

    // Given: the face search returns an empty result
    mockTrpc.patientsRouter.searchPatientsByPicture.useMutation.mockReturnValue(
      {
        data: [],
        isPending: false,
        mutate: vi.fn(),
      },
    );

    render(<ScanFacePage />);

    // When: the capture button is clicked
    await user.click(screen.getByRole("button", { name: "Capture" }));

    // Then: "No matches found" is displayed
    await waitFor(() => {
      expect(screen.getByText("No matches found")).toBeInTheDocument();
    });
  });

  it("displays a webcam and a form in registration mode", async () => {
    const user = userEvent.setup();

    // Given: no matches were found after capturing
    mockTrpc.villageCodesRouter.list.useQuery.mockReturnValue({
      data: [
        { id: "AA", name: "Village Alpha", colorHex: "", isVisible: true },
        { id: "BB", name: "Village Beta", colorHex: "", isVisible: true },
      ],
      isLoading: false,
    });

    const { container } = render(
      <VillageCodeProvider>
        <ScanFacePage />
      </VillageCodeProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Capture" }));
    await screen.findByText("No matches found");

    // When: "Register New Patient" is clicked
    await user.click(
      screen.getByRole("button", { name: "Register New Patient" }),
    );

    // Then: the registration form fields and action buttons are displayed
    expect(container.querySelector('input[name="name"]')).toBeInTheDocument();
    expect(
      container.querySelector('input[name="identificationNumber"]'),
    ).toBeInTheDocument();
    expect(
      container.querySelector('input[name="contactNo"]'),
    ).toBeInTheDocument();
    expect(
      container.querySelector('input[name="drugAllergy"]'),
    ).toBeInTheDocument();

    expect(screen.getByText("POOR card")).toBeInTheDocument();
    expect(screen.getByText("BS2 card")).toBeInTheDocument();
    expect(screen.getByText("Sabai card")).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Create New Patient" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Match Instead" }),
    ).toBeInTheDocument();
  });

  it("displays an error if a village code is not selected while creating a patient", async () => {
    const user = userEvent.setup();

    // Given: the registration form is open with all fields filled but no village code available
    mockTrpc.villageCodesRouter.list.useQuery.mockReturnValue({
      data: [],
      isLoading: false,
    });

    const { container } = render(
      <VillageCodeProvider>
        <ScanFacePage />
        <Toaster />
      </VillageCodeProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Capture" }));
    await screen.findByText("No matches found");
    await user.click(
      screen.getByRole("button", { name: "Register New Patient" }),
    );

    const nameInput = container.querySelector('input[name="name"]');
    const identificationNumberInput = container.querySelector(
      'input[name="identificationNumber"]',
    );
    const contactNoInput = container.querySelector('input[name="contactNo"]');
    const drugAllergyInput = container.querySelector(
      'input[name="drugAllergy"]',
    );
    const dobInput = container.querySelector('input[name="dateOfBirth"]');

    await user.type(nameInput!, "Valid name");
    await user.type(identificationNumberInput!, "Valid id");
    await user.type(contactNoInput!, "1234567");
    await user.type(drugAllergyInput!, "drug allergies");
    await user.type(dobInput!, "2000-10-10");
    await selectMaleGender(user);

    // When: "Create New Patient" is clicked without a village code selected
    await user.click(
      screen.getByRole("button", { name: "Create New Patient" }),
    );

    // Then: an error toast is shown prompting the user to select a village code
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Please select a village code before submitting.",
    );
  });

  it("displays an error if the registration form's button is clicked while an image is not captured", async () => {
    const user = userEvent.setup();

    // Given: the registration form is open with all fields filled but no image captured
    mockTrpc.villageCodesRouter.list.useQuery.mockReturnValue({
      data: [{ id: "1", name: "Village Alpha", colorHex: "", isVisible: true }],
      isLoading: false,
    });

    const { container } = render(
      <VillageCodeProvider>
        <ScanFacePage />
        <Toaster />
      </VillageCodeProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Capture" }));
    await screen.findByText("No matches found");
    await user.click(
      screen.getByRole("button", { name: "Register New Patient" }),
    );

    const nameInput = container.querySelector('input[name="name"]');
    const identificationNumberInput = container.querySelector(
      'input[name="identificationNumber"]',
    );
    const contactNoInput = container.querySelector('input[name="contactNo"]');
    const drugAllergyInput = container.querySelector(
      'input[name="drugAllergy"]',
    );
    const dobInput = container.querySelector('input[name="dateOfBirth"]');

    await user.type(nameInput!, "Valid name");
    await user.type(identificationNumberInput!, "Valid id");
    await user.type(contactNoInput!, "1234567");
    await user.type(drugAllergyInput!, "drug allergies");
    await user.type(dobInput!, "2000-10-10");
    await selectMaleGender(user);

    const createButton = screen.getByRole("button", {
      name: "Create New Patient",
    });

    // When: the user retakes the photo (clearing the captured image) then clicks Create
    await user.click(screen.getByRole("button", { name: "Retake Photo" }));
    await user.click(createButton);

    // Then: an error toast is shown prompting the user to capture an image
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Please capture a face image before submitting.",
    );
  });

  it("displays a webcam and a capture button upon entering the page", async () => {
    render(<ScanFacePage />);
    const webcam = document.getElementById("webcam");
    const captureButton = screen.getByRole("button", { name: "Capture" });

    expect(webcam).toBeInTheDocument();
    expect(captureButton).toBeInTheDocument();
  });

  it("switches between the back and front cameras", async () => {
    const user = userEvent.setup();
    render(<ScanFacePage />);

    const switchButton = screen.getByRole("button", { name: "Switch camera" });
    expect(switchButton).toHaveAttribute("title", "Switch to the front camera");
    await user.click(switchButton);
    expect(switchButton).toHaveAttribute("title", "Switch to the back camera");
  });

  it("changes the button from 'Capture' to 'Retake Photo' when button is clicked", async () => {
    const user = userEvent.setup();
    render(
      <VillageCodeProvider>
        <ScanFacePage />
      </VillageCodeProvider>,
    );
    const captureButton = screen.getByRole("button", { name: "Capture" });
    user.click(captureButton);

    const retakeButton = await screen.findByRole("button", {
      name: "Retake Photo",
    });
    expect(retakeButton).toBeInTheDocument();
  });

  it("changes the image element to a video element when the 'Retake Photo' button is clicked", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <VillageCodeProvider>
        <ScanFacePage />
      </VillageCodeProvider>,
    );
    const captureButton = screen.getByRole("button", { name: "Capture" });

    expect(
      container.querySelector(
        'img[src="data:image/jpeg;base64,mock-string-data"]',
      ),
    ).not.toBeInTheDocument();
    expect(document.getElementById("webcam")).toBeInTheDocument();

    user.click(captureButton);

    await waitFor(() => {
      const capturedImg = container.querySelector(
        'img[src="data:image/jpeg;base64,mock-string-data"]',
      );
      expect(capturedImg).toBeInTheDocument();
      expect(document.getElementById("webcam")).not.toBeInTheDocument();
    });
  });

  it("displays a loading spinner while locating face matches", async () => {
    const user = userEvent.setup();

    mockTrpc.patientsRouter.searchPatientsByPicture.useMutation.mockReturnValue(
      {
        data: undefined,
        isPending: true,
        mutate: vi.fn(),
      },
    );

    render(
      <VillageCodeProvider>
        <ScanFacePage />
      </VillageCodeProvider>,
    );

    user.click(screen.getByRole("button", { name: "Capture" }));

    await waitFor(() => {
      assertLoadingSpinner("Finding face matches...");
    });
  });

  it("displays a message that there is no matching patients, and a button to register new patients if no matching patients", async () => {
    const user = userEvent.setup();

    mockTrpc.patientsRouter.searchPatientsByPicture.useMutation.mockReturnValue(
      {
        data: [],
        isPending: false,
        mutate: vi.fn(),
      },
    );

    render(
      <VillageCodeProvider>
        <ScanFacePage />
      </VillageCodeProvider>,
    );

    user.click(screen.getByRole("button", { name: "Capture" }));

    await waitFor(() => {
      expect(screen.getByText("No matches found")).toBeInTheDocument();
    });
  });

  it("disables the registration button and displays a loading message while registering patients", async () => {
    const user = userEvent.setup();
    // A village is selected, so the submit reaches the request.
    selectVillage(1);

    // Given: the registration form is fully filled and submitted
    mockTrpc.villageCodesRouter.list.useQuery.mockReturnValue({
      data: [{ id: "1", name: "Village Alpha", colorHex: "", isVisible: true }],
      isLoading: false,
    });

    const { container } = render(
      <VillageCodeProvider>
        <ScanFacePage />
        <Toaster />
      </VillageCodeProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Capture" }));
    await screen.findByText("No matches found");
    await user.click(
      screen.getByRole("button", { name: "Register New Patient" }),
    );

    const nameInput = container.querySelector('input[name="name"]');
    const identificationNumberInput = container.querySelector(
      'input[name="identificationNumber"]',
    );
    const contactNoInput = container.querySelector('input[name="contactNo"]');
    const drugAllergyInput = container.querySelector(
      'input[name="drugAllergy"]',
    );
    const dobInput = container.querySelector('input[name="dateOfBirth"]');

    await user.type(nameInput!, "Valid name");
    await user.type(identificationNumberInput!, "Valid id");
    await user.type(contactNoInput!, "1234567");
    await user.type(drugAllergyInput!, "drug allergies");
    await user.type(dobInput!, "2000-10-10");
    await selectMaleGender(user);

    const createButton = screen.getByRole("button", {
      name: "Create New Patient",
    });

    // When: creation is pending after clicking Create
    mockTrpc.patientsRouter.create.useMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: true,
    });

    await user.click(createButton);

    // Then: the create button is disabled and shows a loading message
    expect(createButton).toBeDisabled();
    expect(createButton).toHaveTextContent("Creating new patient...");
  });

  // --- AWS integration: searchPatientsByPicture ---

  it("calls searchPatientsByPicture with the captured image data", async () => {
    const user = userEvent.setup();
    const mockMutate = vi.fn();

    // Given: the page is rendered with a mocked searchPatientsByPicture mutation
    mockTrpc.patientsRouter.searchPatientsByPicture.useMutation.mockReturnValue(
      {
        mutate: mockMutate,
        isIdle: false,
        isPending: false,
        isError: false,
        data: [],
      },
    );

    render(<ScanFacePage />);

    // When: the capture button is clicked
    await user.click(screen.getByRole("button", { name: "Capture" }));

    // Then: searchPatientsByPicture is called with the captured image data
    await waitFor(() => {
      expect(mockMutate).toHaveBeenCalledWith({
        picture: "data:image/jpeg;base64,mock-string-data",
      });
    });
  });

  it("displays an error message when the AWS face search fails", async () => {
    const user = userEvent.setup();

    // Given: the face search mutation returns an error
    mockTrpc.patientsRouter.searchPatientsByPicture.useMutation.mockReturnValue(
      {
        mutate: vi.fn(),
        isIdle: false,
        isPending: false,
        isError: true,
        data: undefined,
      },
    );

    render(<ScanFacePage />);

    // When: the capture button is clicked
    await user.click(screen.getByRole("button", { name: "Capture" }));

    // Then: a server error message is displayed
    await waitFor(() => {
      expect(
        screen.getByText(/server encountered an error/i),
      ).toBeInTheDocument();
    });
  });

  it("lists matching patients, each with one Start Visit action", async () => {
    const user = userEvent.setup();

    // Given: the face search returns multiple patient matches
    mockTrpc.patientsRouter.searchPatientsByPicture.useMutation.mockReturnValue(
      {
        mutate: vi.fn(),
        isIdle: false,
        isPending: false,
        isError: false,
        data: [
          {
            id: 1,
            name: "John Doe",
            patientImageUrl: null,
            dateOfBirth: new Date("1990-01-01"),
            gender: "male",
            drugAllergy: "Penicillin",
          },
          {
            id: 2,
            name: "Jane Smith",
            patientImageUrl: null,
            dateOfBirth: new Date("1985-06-15"),
            gender: "female",
            drugAllergy: "None",
          },
        ],
      },
    );

    render(<ScanFacePage />);

    // When: the capture button is clicked
    await user.click(screen.getByRole("button", { name: "Capture" }));

    // Then: each match is a row with its ID, age/sex, allergy and one action
    const list = await screen.findByRole("list", { name: "Matching patients" });
    expect(
      screen.getByRole("heading", { name: "Face matches" }),
    ).toBeInTheDocument();
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(within(list).getByText("John Doe")).toBeInTheDocument();
    expect(within(list).getByText("Jane Smith")).toBeInTheDocument();
    expect(within(list).getByText("0001")).toBeInTheDocument();
    expect(within(list).getByText("0002")).toBeInTheDocument();
    expect(within(list).getByText(/y M$/)).toBeInTheDocument();
    expect(
      within(list).getByText("Drug allergy: Penicillin"),
    ).toBeInTheDocument();
    expect(
      within(list).getByRole("link", { name: "John Doe" }),
    ).toHaveAttribute("href", "/patient/1");
    expect(
      within(list).getAllByRole("button", { name: /^Start Visit for/ }),
    ).toHaveLength(2);
  });

  it("asks for a village code before creating a visit from a match", async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();
    mockTrpc.visitsRouter.create.useMutation.mockReturnValue({
      mutate,
      isPending: false,
    });
    mockTrpc.patientsRouter.searchPatientsByPicture.useMutation.mockReturnValue(
      {
        mutate: vi.fn(),
        isIdle: false,
        isPending: false,
        isError: false,
        data: [{ id: 1, name: "John Doe", patientImageUrl: null }],
      },
    );

    render(
      <>
        <ScanFacePage />
        <Toaster />
      </>,
    );

    await user.click(screen.getByRole("button", { name: "Capture" }));
    await user.click(
      await screen.findByRole("button", {
        name: "Start Visit for John Doe",
      }),
    );

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Please select a village code before submitting.",
    );
    expect(mutate).not.toHaveBeenCalled();
  });

  it("confirms before creating a second visit from a match", async () => {
    const user = userEvent.setup();
    selectVillage(1);
    const mutate = vi.fn();
    mockTrpc.visitsRouter.create.useMutation.mockReturnValue({
      mutate,
      isPending: false,
    });
    mockTrpc.patientsRouter.searchPatientsByPicture.useMutation.mockReturnValue(
      {
        mutate: vi.fn(),
        isIdle: false,
        isPending: false,
        isError: false,
        data: [{ id: 1, name: "John Doe", patientImageUrl: null }],
      },
    );
    mockTrpc.useUtils.mockImplementation(() => ({
      patientsRouter: { invalidate: vi.fn() },
      visitsRouter: {
        invalidate: vi.fn(),
        hasRecentVisit: {
          fetch: vi.fn().mockResolvedValue({
            hasRecentVisit: true,
            existingVisitDate: new Date("2026-10-24T08:30:00"),
          }),
        },
      },
    }));

    render(<ScanFacePage />);

    await user.click(screen.getByRole("button", { name: "Capture" }));
    await user.click(
      await screen.findByRole("button", {
        name: "Start Visit for John Doe",
      }),
    );

    const confirmButton = await screen.findByRole("button", {
      name: "Start Another Visit",
    });
    expect(screen.getByRole("dialog")).toHaveTextContent(
      "John Doe already has a visit",
    );
    expect(mutate).not.toHaveBeenCalled();

    await user.click(confirmButton);
    expect(mutate).toHaveBeenCalledWith({ patientId: 1, villageCodeId: 1 });
  });

  it("offers 'Register New Patient' when matches are found", async () => {
    const user = userEvent.setup();

    // Given: the face search returns at least one match
    mockTrpc.patientsRouter.searchPatientsByPicture.useMutation.mockReturnValue(
      {
        mutate: vi.fn(),
        isIdle: false,
        isPending: false,
        isError: false,
        data: [{ id: 1, name: "John Doe", patientImageUrl: null }],
      },
    );

    render(<ScanFacePage />);

    // When: the capture button is clicked
    await user.click(screen.getByRole("button", { name: "Capture" }));

    // Then: the "Register New Patient" button is shown alongside the results
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Register New Patient" }),
      ).toBeInTheDocument();
    });
  });

  it("switches to the registration form from the matches", async () => {
    const user = userEvent.setup();

    // Given: the face search returned matches and the results are displayed
    mockTrpc.patientsRouter.searchPatientsByPicture.useMutation.mockReturnValue(
      {
        mutate: vi.fn(),
        isIdle: false,
        isPending: false,
        isError: false,
        data: [{ id: 1, name: "John Doe", patientImageUrl: null }],
      },
    );

    mockTrpc.villageCodesRouter.list.useQuery.mockReturnValue({
      data: [{ id: "1", name: "Village Alpha", colorHex: "", isVisible: true }],
      isLoading: false,
    });

    render(
      <VillageCodeProvider>
        <ScanFacePage />
      </VillageCodeProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Capture" }));
    await waitFor(() =>
      screen.getByRole("button", { name: "Register New Patient" }),
    );

    // When: "Register New Patient" is clicked
    await user.click(
      screen.getByRole("button", { name: "Register New Patient" }),
    );

    // Then: the registration form is displayed
    expect(
      screen.getByRole("button", { name: "Create New Patient" }),
    ).toBeInTheDocument();
  });

  // --- AWS integration: create patient ---

  it("shows a success toast and resets the form after successful patient creation", async () => {
    const user = userEvent.setup();

    let capturedOnSuccess: (() => void) | undefined;

    // Given: the registration form is fully filled and submitted successfully
    mockMutation(
      mockTrpc.patientsRouter.create.useMutation,
      (_input, options) => {
        capturedOnSuccess = () =>
          options.onSuccess?.({ id: 7, name: "John Doe" });
      },
    );

    mockUseVillageCode.mockReturnValue({
      selectedVillageCodeId: 1,
      setSelectedVillageCodeId: vi.fn(),
      villageCodes: [{ id: 1, name: "Village Alpha" }],
      isLoading: false,
      isError: false,
      error: null,
    });

    const { container } = render(
      <VillageCodeProvider>
        <ScanFacePage />
        <Toaster />
      </VillageCodeProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Capture" }));
    await screen.findByText("No matches found");
    await user.click(
      screen.getByRole("button", { name: "Register New Patient" }),
    );

    await user.type(container.querySelector('input[name="name"]')!, "John Doe");
    await user.type(
      container.querySelector('input[name="identificationNumber"]')!,
      "ID123",
    );
    await user.type(
      container.querySelector('input[name="contactNo"]')!,
      "1234567",
    );
    await user.type(
      container.querySelector('input[name="drugAllergy"]')!,
      "none",
    );
    await user.type(
      container.querySelector('input[name="dateOfBirth"]')!,
      "2000-01-01",
    );
    await user.selectOptions(
      container.querySelector('select[name="gender"]')!,
      "male",
    );

    await user.click(
      screen.getByRole("button", { name: "Create New Patient" }),
    );

    // When: the creation succeeds
    act(() => capturedOnSuccess?.());

    // Then: a success toast is shown and the form resets to the webcam view
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Patient created successfully!",
    );
    expect(document.getElementById("webcam")).toBeInTheDocument();
  });

  it("shows an error toast when patient creation fails", async () => {
    const user = userEvent.setup();

    let capturedOnError: ((error: unknown) => void) | undefined;

    // Given: the registration form is fully filled and submitted
    mockMutation(
      mockTrpc.patientsRouter.create.useMutation,
      (_input, options) => {
        capturedOnError = options.onError;
      },
    );

    mockUseVillageCode.mockReturnValue({
      selectedVillageCodeId: 1,
      setSelectedVillageCodeId: vi.fn(),
      villageCodes: [{ id: 1, name: "Village Alpha" }],
      isLoading: false,
      isError: false,
      error: null,
    });

    const { container } = render(
      <VillageCodeProvider>
        <ScanFacePage />
        <Toaster />
      </VillageCodeProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Capture" }));
    await screen.findByText("No matches found");
    await user.click(
      screen.getByRole("button", { name: "Register New Patient" }),
    );

    await user.type(container.querySelector('input[name="name"]')!, "John Doe");
    await user.type(
      container.querySelector('input[name="identificationNumber"]')!,
      "ID123",
    );
    await user.type(
      container.querySelector('input[name="contactNo"]')!,
      "1234567",
    );
    await user.type(
      container.querySelector('input[name="drugAllergy"]')!,
      "none",
    );
    await user.type(
      container.querySelector('input[name="dateOfBirth"]')!,
      "2000-01-01",
    );
    await user.selectOptions(
      container.querySelector('select[name="gender"]')!,
      "male",
    );

    await user.click(
      screen.getByRole("button", { name: "Create New Patient" }),
    );

    // When: the creation fails
    act(() => capturedOnError?.(new Error("Server error")));

    // Then: an error toast is shown
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Failed to create patient. Please try again.",
    );
  });

  // --- Camera: null screenshot ---

  it("does not switch to captured state when the webcam returns a null screenshot", async () => {
    const user = userEvent.setup();

    // Given: the webcam returns null instead of image data
    const originalGetScreenshot = Webcam.prototype.getScreenshot;
    Webcam.prototype.getScreenshot = () => null;

    try {
      const { container } = render(<ScanFacePage />);

      // When: the capture button is clicked
      await user.click(screen.getByRole("button", { name: "Capture" }));

      // Then: the page remains in the webcam state with no captured image
      await waitFor(() => {
        expect(document.getElementById("webcam")).toBeInTheDocument();
        expect(
          container.querySelector(
            'img[src="data:image/jpeg;base64,mock-string-data"]',
          ),
        ).not.toBeInTheDocument();
      });
    } finally {
      Webcam.prototype.getScreenshot = originalGetScreenshot;
    }
  });

  const capturedImage = "data:image/jpeg;base64,mock-string-data";

  const searchablePatients = [
    {
      id: 12,
      name: "Ada Lovelace",
      identificationNumber: "ID-99",
      villageCode: "PC",
      patientImageUrl: null,
    },
    {
      id: 44,
      name: "Grace Hopper",
      identificationNumber: "GH-1",
      villageCode: "SV",
      patientImageUrl: null,
    },
  ];

  function selectVillage(id: number) {
    mockUseVillageCode.mockReturnValue({
      selectedVillageCodeId: id,
      setSelectedVillageCodeId: vi.fn(),
      villageCodes: [{ id, name: "Village Alpha" }],
      isLoading: false,
      isError: false,
      error: null,
    });
  }

  function mockPatientSearch() {
    mockTrpc.patientsRouter.listWithLatestVisit.useQuery.mockReturnValue({
      data: searchablePatients,
      isLoading: false,
      isError: false,
    });
  }

  async function openLinkExistingPatient(
    user: ReturnType<typeof userEvent.setup>,
  ) {
    await user.click(screen.getByRole("button", { name: "Capture" }));
    await user.click(
      await screen.findByRole("button", { name: "Link Existing Patient" }),
    );
    expect(
      await screen.findByPlaceholderText("Search by name or ID"),
    ).toBeInTheDocument();
  }

  it("shows Link Existing Patient only after a photo is taken", async () => {
    const user = userEvent.setup();
    render(
      <VillageCodeProvider>
        <ScanFacePage />
      </VillageCodeProvider>,
    );

    expect(
      screen.queryByRole("button", { name: "Link Existing Patient" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Capture" }));

    expect(
      await screen.findByRole("button", { name: "Link Existing Patient" }),
    ).toBeInTheDocument();
  });

  it("searches existing patients by name or ID and shows Update face", async () => {
    const user = userEvent.setup();
    mockPatientSearch();

    render(
      <VillageCodeProvider>
        <ScanFacePage />
      </VillageCodeProvider>,
    );

    await openLinkExistingPatient(user);

    const search = screen.getByPlaceholderText("Search by name or ID");
    await user.type(search, "Ada");

    expect(await screen.findByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText("PC0012")).toBeInTheDocument();
    expect(screen.getByText("ID-99")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Update Face for Ada Lovelace" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Grace Hopper")).not.toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "gh-1");
    expect(await screen.findByText("Grace Hopper")).toBeInTheDocument();
    expect(screen.queryByText("Ada Lovelace")).not.toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "0012");
    expect(await screen.findByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.queryByText("Grace Hopper")).not.toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "SV44");
    expect(await screen.findByText("Grace Hopper")).toBeInTheDocument();
    expect(screen.queryByText("Ada Lovelace")).not.toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "zzzz-no-patient");
    expect(
      await screen.findByText("No matching patients found."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Update Face for/ }),
    ).not.toBeInTheDocument();
  });

  it("updates the patient face, creates a visit, and shows a success toast", async () => {
    const user = userEvent.setup();
    selectVillage(1);
    mockPatientSearch();
    const mutate = mockMutation(
      mockTrpc.patientsRouter.updateFace.useMutation,
      (_input, options) => options.onSuccess?.(),
    );

    render(
      <VillageCodeProvider>
        <ScanFacePage />
        <Toaster />
      </VillageCodeProvider>,
    );

    await openLinkExistingPatient(user);
    await user.type(screen.getByPlaceholderText("Search by name or ID"), "Ada");
    await user.click(
      await screen.findByRole("button", { name: /^Update Face for/ }),
    );

    expect(mutate).toHaveBeenCalledWith({
      id: 12,
      patientImage: capturedImage,
      villageCodeId: 1,
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Face updated and visit created successfully!",
    );
    expect(
      await screen.findByRole("button", { name: "Capture" }),
    ).toBeInTheDocument();
  });

  it("shows an error toast when updating the face fails", async () => {
    const user = userEvent.setup();
    selectVillage(1);
    mockPatientSearch();
    mockMutation(
      mockTrpc.patientsRouter.updateFace.useMutation,
      (_input, options) =>
        options.onError?.({
          message: "boom",
          data: { code: "INTERNAL_SERVER_ERROR" },
        }),
    );

    render(
      <VillageCodeProvider>
        <ScanFacePage />
        <Toaster />
      </VillageCodeProvider>,
    );

    await openLinkExistingPatient(user);
    await user.type(screen.getByPlaceholderText("Search by name or ID"), "Ada");
    await user.click(
      await screen.findByRole("button", { name: /^Update Face for/ }),
    );

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Failed to update face. Please try again.",
    );
    expect(
      screen.getByRole("button", { name: /^Update Face for/ }),
    ).toBeInTheDocument();
  });

  it("asks for a retake when no face is detected in the photo", async () => {
    const user = userEvent.setup();
    selectVillage(1);
    mockPatientSearch();
    mockMutation(
      mockTrpc.patientsRouter.updateFace.useMutation,
      (_input, options) =>
        options.onError?.({
          message: "No face detected. Please retake the photo.",
          data: { code: "UNPROCESSABLE_CONTENT" },
        }),
    );

    render(
      <VillageCodeProvider>
        <ScanFacePage />
        <Toaster />
      </VillageCodeProvider>,
    );

    await openLinkExistingPatient(user);
    await user.type(screen.getByPlaceholderText("Search by name or ID"), "Ada");
    await user.click(
      await screen.findByRole("button", { name: /^Update Face for/ }),
    );

    expect(await screen.findByRole("status")).toHaveTextContent(
      "No face detected. Please retake the photo.",
    );
    expect(
      screen.getByRole("button", { name: /^Update Face for/ }),
    ).toBeInTheDocument();
  });

  it("asks for a village code before updating a face", async () => {
    const user = userEvent.setup();
    mockPatientSearch();
    const mutate = vi.fn();
    mockTrpc.patientsRouter.updateFace.useMutation.mockReturnValue({
      mutate,
      isPending: false,
    });

    render(
      <VillageCodeProvider>
        <ScanFacePage />
        <Toaster />
      </VillageCodeProvider>,
    );

    await openLinkExistingPatient(user);
    await user.type(screen.getByPlaceholderText("Search by name or ID"), "Ada");
    await user.click(
      await screen.findByRole("button", { name: /^Update Face for/ }),
    );

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Please select a village code before submitting.",
    );
    expect(mutate).not.toHaveBeenCalled();
  });

  it("disables Update face and Match Instead while the mutation is pending", async () => {
    const user = userEvent.setup();
    mockPatientSearch();
    mockTrpc.patientsRouter.updateFace.useMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: true,
      variables: { id: 12 },
    });

    render(
      <VillageCodeProvider>
        <ScanFacePage />
      </VillageCodeProvider>,
    );

    await openLinkExistingPatient(user);
    await user.type(screen.getByPlaceholderText("Search by name or ID"), "Ada");

    expect(
      await screen.findByRole("button", { name: /^Updating…/ }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Match Instead" }),
    ).toBeDisabled();
  });

  it("confirms before creating a second visit when one was just recorded", async () => {
    const user = userEvent.setup();
    selectVillage(1);
    mockPatientSearch();
    const mutate = vi.fn();
    mockTrpc.patientsRouter.updateFace.useMutation.mockReturnValue({
      mutate,
      isPending: false,
    });
    mockTrpc.useUtils.mockImplementation(() => ({
      patientsRouter: { invalidate: vi.fn() },
      visitsRouter: {
        invalidate: vi.fn(),
        hasRecentVisit: {
          fetch: vi.fn().mockResolvedValue({
            hasRecentVisit: true,
            existingVisitDate: new Date("2026-10-24T08:30:00"),
          }),
        },
      },
    }));

    render(
      <VillageCodeProvider>
        <ScanFacePage />
      </VillageCodeProvider>,
    );

    await openLinkExistingPatient(user);
    await user.type(screen.getByPlaceholderText("Search by name or ID"), "Ada");
    await user.click(
      await screen.findByRole("button", { name: /^Update Face for/ }),
    );

    const confirmButton = await screen.findByRole("button", {
      name: "Update Face",
    });
    expect(mutate).not.toHaveBeenCalled();

    await user.click(confirmButton);
    expect(mutate).toHaveBeenCalledWith({
      id: 12,
      patientImage: capturedImage,
      villageCodeId: 1,
    });
  });

  // --- Find patient: start a visit without the camera ---

  it("starts a visit from Find patient without a photo", async () => {
    const user = userEvent.setup();
    selectVillage(1);
    mockPatientSearch();
    const mutate = mockMutation(
      mockTrpc.visitsRouter.create.useMutation,
      (input, options) => options.onSuccess?.({}, input),
    );

    render(
      <>
        <ScanFacePage />
        <Toaster />
      </>,
    );

    await user.type(
      screen.getByRole("searchbox", {
        name: "Search patients to start a visit",
      }),
      "Grace",
    );
    await user.click(
      await screen.findByRole("button", {
        name: "Start Visit for Grace Hopper",
      }),
    );

    expect(mutate).toHaveBeenCalledWith({ patientId: 44, villageCodeId: 1 });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Visit started for Grace Hopper.",
    );
    expect(screen.getByText("Visit started")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Start Visit for Grace/ }),
    ).not.toBeInTheDocument();
  });

  it("says when Find patient has no results", async () => {
    const user = userEvent.setup();
    mockPatientSearch();
    render(<ScanFacePage />);

    await user.type(
      screen.getByRole("searchbox", {
        name: "Search patients to start a visit",
      }),
      "zzzz-no-patient",
    );

    expect(await screen.findByText(/No patients match/)).toBeInTheDocument();
  });

  it("warns when no village is selected, and not once one is", () => {
    const { unmount } = render(<ScanFacePage />);
    expect(screen.getByText(/No village selected/)).toBeInTheDocument();
    unmount();

    selectVillage(1);
    render(<ScanFacePage />);
    expect(screen.queryByText(/No village selected/)).not.toBeInTheDocument();
  });

  it("goes back to matching when the photo is retaken while linking", async () => {
    const user = userEvent.setup();
    render(<ScanFacePage />);

    await openLinkExistingPatient(user);
    await user.click(screen.getByRole("button", { name: "Retake Photo" }));
    await user.click(await screen.findByRole("button", { name: "Capture" }));

    expect(
      await screen.findByRole("heading", { name: "Face matches" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByPlaceholderText("Search by name or ID"),
    ).not.toBeInTheDocument();
  });

  // --- Regressions: requests in flight keep their outcome ---

  function mockMatches(data: { id: number; name: string }[]) {
    mockTrpc.patientsRouter.searchPatientsByPicture.useMutation.mockReturnValue(
      {
        mutate: vi.fn(),
        isIdle: false,
        isPending: false,
        isError: false,
        data: data.map((patient) => ({ ...patient, patientImageUrl: null })),
      },
    );
  }

  function mockRecentVisit() {
    mockTrpc.useUtils.mockImplementation(() => ({
      patientsRouter: { invalidate: vi.fn() },
      visitsRouter: {
        invalidate: vi.fn(),
        hasRecentVisit: {
          fetch: vi.fn().mockResolvedValue({
            hasRecentVisit: true,
            existingVisitDate: new Date("2026-10-24T08:30:00"),
          }),
        },
      },
    }));
  }

  it("shows matching, not 'capture a photo', on the first render after a capture", async () => {
    const user = userEvent.setup();
    // The request was sent in the capture click but has not reported pending.
    mockTrpc.patientsRouter.searchPatientsByPicture.useMutation.mockReturnValue(
      { mutate: vi.fn(), isIdle: true, isPending: false, isError: false },
    );
    render(<ScanFacePage />);

    await user.click(screen.getByRole("button", { name: "Capture" }));

    expect(
      screen.queryByText("Capture a photo to find matches."),
    ).not.toBeInTheDocument();
    assertLoadingSpinner("Finding face matches...");
  });

  it("blocks retaking and Match Instead while a face is being linked, and still lands the result", async () => {
    const user = userEvent.setup();
    selectVillage(1);
    mockPatientSearch();
    let answer: (() => void) | undefined;
    mockMutation(
      mockTrpc.patientsRouter.updateFace.useMutation,
      (_input, options) => {
        answer = () => options.onSuccess?.();
      },
    );
    render(
      <>
        <ScanFacePage />
        <Toaster />
      </>,
    );
    await openLinkExistingPatient(user);
    await user.type(screen.getByPlaceholderText("Search by name or ID"), "Ada");
    await user.click(
      await screen.findByRole("button", { name: /^Update Face for/ }),
    );

    // While the request is in flight, the photo and mode are locked.
    await waitFor(() => expect(answer).toBeDefined());
    expect(screen.getByRole("button", { name: "Retake Photo" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Match Instead" }),
    ).toBeDisabled();

    act(() => answer?.());

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Face updated and visit created successfully!",
    );
    expect(screen.getByRole("button", { name: "Capture" })).toBeEnabled();
  });

  it("keeps a visit's toast and mark when the match panel is left before the server answers", async () => {
    const user = userEvent.setup();
    selectVillage(1);
    mockMatches([{ id: 1, name: "John Doe" }]);
    let answer: (() => void) | undefined;
    mockMutation(mockTrpc.visitsRouter.create.useMutation, (input, options) => {
      answer = () => options.onSuccess?.({}, input);
    });
    render(
      <>
        <ScanFacePage />
        <Toaster />
      </>,
    );
    await user.click(screen.getByRole("button", { name: "Capture" }));
    await user.click(
      await screen.findByRole("button", { name: "Start Visit for John Doe" }),
    );
    await waitFor(() => expect(answer).toBeDefined());

    // When: the photo is retaken and the visit is created meanwhile
    await user.click(screen.getByRole("button", { name: "Retake Photo" }));
    act(() => answer?.());

    // Then: the toast shows, and the next capture still marks the visit
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Visit started for John Doe.",
    );
    await user.click(screen.getByRole("button", { name: "Capture" }));
    expect(await screen.findByText("Visit started")).toBeInTheDocument();
  });

  it("cannot cancel the duplicate-visit prompt once the visit is being created", async () => {
    const user = userEvent.setup();
    selectVillage(1);
    mockMatches([{ id: 1, name: "John Doe" }]);
    mockRecentVisit();
    const mutate = mockMutation(mockTrpc.visitsRouter.create.useMutation);
    render(<ScanFacePage />);
    await user.click(screen.getByRole("button", { name: "Capture" }));
    await user.click(
      await screen.findByRole("button", { name: "Start Visit for John Doe" }),
    );
    await user.click(
      await screen.findByRole("button", { name: "Start Another Visit" }),
    );
    expect(mutate).toHaveBeenCalledTimes(1);

    // While creating: Cancel is disabled and Escape does not close the prompt.
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Starting…" })).toBeDisabled();
  });

  it("starts one visit at a time across the matches and Find patient", async () => {
    const user = userEvent.setup();
    selectVillage(1);
    mockPatientSearch();
    mockMatches([{ id: 12, name: "Ada Lovelace" }]);
    const mutate = mockMutation(mockTrpc.visitsRouter.create.useMutation);
    render(<ScanFacePage />);
    await user.click(screen.getByRole("button", { name: "Capture" }));
    await user.click(
      await screen.findByRole("button", {
        name: "Start Visit for Ada Lovelace",
      }),
    );
    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));

    await user.type(
      screen.getByRole("searchbox", {
        name: "Search patients to start a visit",
      }),
      "Grace",
    );
    expect(
      await screen.findByRole("button", {
        name: "Start Visit for Grace Hopper",
      }),
    ).toBeDisabled();
  });
});
