import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRouter } from "next/router";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import ConsultsPage from "@/pages/consults/[patientId]";
import { trpc } from "@/utils/trpc";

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
});

vi.mock("next/router", () => ({ useRouter: vi.fn() }));
vi.mock("@/components/patient-documents/PatientDocuments", () => ({
  default: () => null,
}));
vi.mock("@/utils/trpc", () => ({
  trpc: {
    useUtils: vi.fn(),
    patientsRouter: { getById: { useQuery: vi.fn() } },
    visitsRouter: { getByPatientId: { useQuery: vi.fn() } },
    vitalsRouter: { getByVisitId: { useQuery: vi.fn() } },
    eyesightRouter: { getByVisitId: { useQuery: vi.fn() } },
    consultsRouter: {
      getByVisitId: { useQuery: vi.fn() },
      create: { useMutation: vi.fn() },
      update: { useMutation: vi.fn() },
    },
    medicationStockRouter: {
      listGroupByActiveIngredient: { useQuery: vi.fn() },
    },
  },
}));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockTrpc = trpc as any;

const VISIT = { id: 10, date: new Date("2025-06-15T10:30:00") };
const SAVED_CONSULT = {
  id: 5,
  visitId: VISIT.id,
  date: new Date(),
  isAuthor: true,
  pastMedicalHistory: "Asthma",
  consultation: "Wheeze on exertion",
  treatmentPlan: null,
  remarks: null,
  diagnoses: [
    { id: 1, consultId: 5, details: "Asthma", category: "Respiratory" },
  ],
};

const loaded = (data: unknown) => ({ data, isLoading: false, isError: false });
let createMutate: ReturnType<typeof vi.fn>;
let confirm: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  toast.dismiss();
  localStorage.clear();
  vi.mocked(useRouter).mockReturnValue({
    query: { patientId: "1" },
    isReady: true,
  } as unknown as ReturnType<typeof useRouter>);
  mockTrpc.useUtils.mockReturnValue({
    consultsRouter: { getByVisitId: { invalidate: vi.fn() } },
    medicationStockRouter: { invalidate: vi.fn() },
  });
  mockTrpc.patientsRouter.getById.useQuery.mockReturnValue(
    loaded({ id: 1, name: "John Doe", drugAllergy: "NKDA" }),
  );
  mockTrpc.visitsRouter.getByPatientId.useQuery.mockReturnValue(
    loaded([VISIT]),
  );
  mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue(loaded(null));
  mockTrpc.eyesightRouter.getByVisitId.useQuery.mockReturnValue(loaded(null));
  mockTrpc.consultsRouter.getByVisitId.useQuery.mockReturnValue(
    loaded([SAVED_CONSULT]),
  );
  mockTrpc.medicationStockRouter.listGroupByActiveIngredient.useQuery.mockReturnValue(
    loaded([]),
  );
  createMutate = vi.fn();
  mockTrpc.consultsRouter.create.useMutation.mockReturnValue({
    mutate: createMutate,
    isPending: false,
  });
  mockTrpc.consultsRouter.update.useMutation.mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
  });
  confirm = vi.spyOn(window, "confirm");
});

afterEach(() => confirm.mockRestore());

function renderPage() {
  return render(
    <>
      <Toaster />
      <ConsultsPage />
    </>,
  );
}

async function clickEdit(user: ReturnType<typeof userEvent.setup>) {
  const panel = screen.getByRole("button", { name: /Previous consults/ });
  if (panel.getAttribute("aria-expanded") === "false") await user.click(panel);
  await user.click(screen.getByRole("button", { name: "Edit" }));
}

test("switches to editing at once when the new consult is empty", async () => {
  const user = userEvent.setup();
  renderPage();

  await clickEdit(user);

  expect(confirm).not.toHaveBeenCalled();
  expect(
    screen.getByRole("form", { name: "Edit consult" }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText(/Consultation/)).toHaveValue(
    "Wheeze on exertion",
  );
});

test("asks before Edit discards a typed consult, and keeps it when told to", async () => {
  const user = userEvent.setup();
  renderPage();
  await user.type(screen.getByLabelText(/Consultation/), "Fever for 3 days");

  confirm.mockReturnValue(false);
  await clickEdit(user);
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText(/Consultation/)).toHaveValue("Fever for 3 days");
  expect(
    screen.getByRole("form", { name: "Doctor's consult form" }),
  ).toBeInTheDocument();

  confirm.mockReturnValue(true);
  await clickEdit(user);
  expect(screen.getByLabelText(/Consultation/)).toHaveValue(
    "Wheeze on exertion",
  );
});

test("blocks switching to Edit while a consult is saving", async () => {
  const user = userEvent.setup();
  renderPage();
  await user.type(screen.getByLabelText(/Past Medical History/), "None");
  await user.type(screen.getByLabelText(/Consultation/), "Fever");
  await user.click(screen.getByRole("combobox", { name: /Category/ }));
  await user.click(
    await screen.findByRole("option", { name: "Cardiovascular" }),
  );
  await user.type(screen.getByLabelText(/Details/), "Hypertension");
  await user.click(screen.getByRole("button", { name: "Save Consult" }));
  await waitFor(() => expect(createMutate).toHaveBeenCalledTimes(1));

  await act(() => clickEdit(user));

  expect(confirm).not.toHaveBeenCalled();
  expect(
    await screen.findByText("Wait for the consult to finish saving."),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("form", { name: "Doctor's consult form" }),
  ).toBeInTheDocument();
});

test("shows a failed load of the visit's vitals and consults as an error, not as missing", async () => {
  const failed = {
    data: undefined,
    isLoading: false,
    isError: true,
    refetch: vi.fn(),
  };
  mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue(failed);
  mockTrpc.consultsRouter.getByVisitId.useQuery.mockReturnValue(failed);
  renderPage();

  expect(
    screen.getByText(/Vitals for this visit could not be loaded/),
  ).toBeInTheDocument();
  expect(screen.queryByText("No vitals recorded for this visit.")).toBeNull();
  expect(
    screen.getByText(/Previous consults could not be loaded/),
  ).toBeInTheDocument();
});

test("keeps the page and the typed consult when a background refresh fails", async () => {
  const user = userEvent.setup();
  const { rerender } = renderPage();
  await user.type(screen.getByLabelText(/Consultation/), "Fever");

  mockTrpc.visitsRouter.getByPatientId.useQuery.mockReturnValue({
    data: [VISIT],
    isLoading: false,
    isError: true,
    refetch: vi.fn(),
  });
  rerender(
    <>
      <Toaster />
      <ConsultsPage />
    </>,
  );

  expect(screen.getByText(/Couldn't refresh/)).toBeInTheDocument();
  expect(screen.getByLabelText(/Consultation/)).toHaveValue("Fever");
});
