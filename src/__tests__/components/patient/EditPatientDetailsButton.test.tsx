import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { EditPatientDetailsButton } from "@/components/patient/EditPatientDetailsButton";

const mockTrpc = vi.hoisted(() => ({
  patientsRouter: {
    getById: { useQuery: vi.fn() },
  },
}));

vi.mock("@/utils/trpc", () => ({ trpc: mockTrpc }));

// EditPatientForm has its own tests.
vi.mock("@/components/patient/EditPatientForm", () => ({
  default: ({
    patient,
    onSuccess,
    onSaving,
  }: {
    patient: { name: string };
    onSuccess?: () => void;
    onSaving?: () => void;
  }) => (
    <div>
      <p>Editing {patient.name}</p>
      <button type="button" onClick={onSuccess}>
        Mock save
      </button>
      <button type="button" onClick={onSaving}>
        Mock start saving
      </button>
    </div>
  ),
}));

type EditPatientDetailsPatient = NonNullable<
  ComponentProps<typeof EditPatientDetailsButton>["patient"]
>;

const PATIENT = { id: 12, name: "Alice Tan" };

function mockPatient(result: Record<string, unknown>) {
  mockTrpc.patientsRouter.getById.useQuery.mockReturnValue({
    data: undefined,
    isLoading: false,
    ...result,
  });
}

describe("EditPatientDetailsButton", () => {
  beforeEach(() => {
    mockPatient({ data: PATIENT });
  });

  it("only fetches the patient once the modal is opened", async () => {
    // Given - the button on its own
    const user = userEvent.setup();
    render(<EditPatientDetailsButton patientId={12} />);
    // Then - the patient query is disabled and no modal shows
    expect(mockTrpc.patientsRouter.getById.useQuery).toHaveBeenLastCalledWith(
      { id: 12 },
      { enabled: false },
    );
    expect(screen.queryByText("Editing Alice Tan")).not.toBeInTheDocument();
    // When - the button is clicked
    await user.click(
      screen.getByRole("button", { name: "Edit Patient Details" }),
    );
    // Then - the patient is fetched and the form opens with it
    expect(mockTrpc.patientsRouter.getById.useQuery).toHaveBeenLastCalledWith(
      { id: 12 },
      { enabled: true },
    );
    expect(await screen.findByText("Editing Alice Tan")).toBeInTheDocument();
  });

  it("uses the given patient without fetching it", async () => {
    // Given - the button with a patient the page has already loaded
    const user = userEvent.setup();
    render(
      <EditPatientDetailsButton
        patient={PATIENT as unknown as EditPatientDetailsPatient}
      />,
    );
    // When - the button is clicked
    await user.click(
      screen.getByRole("button", { name: "Edit Patient Details" }),
    );
    // Then - the form opens with the given patient and the query stays disabled
    expect(await screen.findByText("Editing Alice Tan")).toBeInTheDocument();
    expect(mockTrpc.patientsRouter.getById.useQuery).not.toHaveBeenCalledWith(
      expect.anything(),
      { enabled: true },
    );
  });

  it("does not show a spinner for a given patient", async () => {
    // Given - a disabled query reports loading, as React Query does
    mockPatient({ isLoading: true });
    const user = userEvent.setup();
    render(
      <EditPatientDetailsButton
        patient={PATIENT as unknown as EditPatientDetailsPatient}
      />,
    );
    // When - the modal is opened
    await user.click(
      screen.getByRole("button", { name: "Edit Patient Details" }),
    );
    // Then - the form shows straight away
    expect(screen.queryByText("Loading patient...")).not.toBeInTheDocument();
    expect(await screen.findByText("Editing Alice Tan")).toBeInTheDocument();
  });

  it("shows a spinner while the patient loads", async () => {
    // Given - the patient is still loading
    mockPatient({ isLoading: true });
    const user = userEvent.setup();
    render(<EditPatientDetailsButton patientId={12} />);
    // When - the modal is opened
    await user.click(
      screen.getByRole("button", { name: "Edit Patient Details" }),
    );
    // Then - a spinner shows instead of the form
    expect(screen.getByText("Loading patient...")).toBeInTheDocument();
  });

  it("shows a message when the patient does not exist", async () => {
    // Given - no patient matches the id
    mockPatient({ data: null });
    const user = userEvent.setup();
    render(<EditPatientDetailsButton patientId={12} />);
    // When - the modal is opened
    await user.click(
      screen.getByRole("button", { name: "Edit Patient Details" }),
    );
    // Then - a not found message shows
    expect(screen.getByText("Patient not found")).toBeInTheDocument();
  });

  it("closes and calls onSaved after a save", async () => {
    // Given - the modal is open
    const onSaved = vi.fn();
    const user = userEvent.setup();
    render(<EditPatientDetailsButton patientId={12} onSaved={onSaved} />);
    await user.click(
      screen.getByRole("button", { name: "Edit Patient Details" }),
    );
    // When - the patient is saved
    // The modal opens on the next animation frame, so wait for it.
    await user.click(await screen.findByRole("button", { name: "Mock save" }));
    // Then - onSaved runs and the modal closes
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Editing Alice Tan")).not.toBeInTheDocument();
  });

  it("cannot be closed while the save is running, then closes when it lands (regression)", async () => {
    const onSaved = vi.fn();
    const user = userEvent.setup();
    render(<EditPatientDetailsButton patientId={12} onSaved={onSaved} />);
    await user.click(
      screen.getByRole("button", { name: "Edit Patient Details" }),
    );
    await user.click(
      await screen.findByRole("button", { name: "Mock start saving" }),
    );

    await user.keyboard("{Escape}");
    expect(screen.getByText("Editing Alice Tan")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Mock save" }));
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Editing Alice Tan")).not.toBeInTheDocument();
  });

  it("shows a load error with a retry, not 'not found', when the fetch fails (regression)", async () => {
    const refetch = vi.fn();
    mockPatient({ isError: true, error: new Error("offline"), refetch });
    const user = userEvent.setup();
    render(<EditPatientDetailsButton patientId={12} />);
    await user.click(
      screen.getByRole("button", { name: "Edit Patient Details" }),
    );

    expect(screen.queryByText("Patient not found")).not.toBeInTheDocument();
    expect(screen.getByText(/Couldn't load this patient/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(refetch).toHaveBeenCalled();
  });
});
