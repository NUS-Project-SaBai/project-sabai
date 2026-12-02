import { cleanup, render, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { trpc } from "@/utils/trpc";
import { VillageCodeProvider } from "@/lib/context/VillageCodeContext";
import RegistrationPage from "@/components/scanFace/RegistrationPage";
import { Mode } from "@/types/scan";

vi.mock("@/utils/trpc", () => ({
  trpc: {
    useUtils: vi.fn(() => ({
      patientsRouter: { invalidate: vi.fn() },
    })),
    patientsRouter: {
      create: {
        useMutation: vi.fn(),
      },
    },
    villageCodesRouter: {
      list: {
        useQuery: vi.fn(() => ({
          data: [],
          isLoading: false,
          isError: false,
          error: null,
        })),
      },
    },
  },
}));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockTrpc = trpc as any;

const noop = vi.fn();

function renderPage(imgDetails: string | null = "data:image/jpeg;base64,x") {
  return render(
    <VillageCodeProvider>
      <RegistrationPage
        imgDetails={imgDetails}
        setImgDetails={noop}
        setMode={noop as unknown as React.Dispatch<React.SetStateAction<Mode>>}
      />
    </VillageCodeProvider>,
  );
}

/** Returns a YYYY-MM-DD string for a patient who turns `years` old today. */
function dobYearsAgo(years: number): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  return d.toISOString().slice(0, 10);
}

/** Returns a YYYY-MM-DD string (local calendar day) `days` from today. */
function dateDaysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

describe("RegistrationPage — child vitals conditional visibility", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTrpc.patientsRouter.create.useMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("does not show child vitals section on initial render", () => {
    // Given: the registration form is rendered with no DOB entered
    const { container } = renderPage();

    // When: the form is displayed
    const dobInput = container.querySelector('input[name="dateOfBirth"]');

    // Then: the DOB field is present but child vitals fields are not
    expect(dobInput).toBeInTheDocument();
    expect(
      container.querySelector('select[name="scoliosis"]'),
    ).not.toBeInTheDocument();
    expect(
      container.querySelector('select[name="pallor"]'),
    ).not.toBeInTheDocument();
    expect(
      container.querySelector('select[name="pubarche"]'),
    ).not.toBeInTheDocument();
  });

  it("does not show child vitals section for an adult DOB", async () => {
    // Given: the registration form is rendered
    const user = userEvent.setup();
    const { container } = renderPage();

    // When: an adult DOB (age ≥ 18) is entered
    const dobInput = container.querySelector('input[name="dateOfBirth"]')!;
    await user.type(dobInput, dobYearsAgo(25));

    // Then: the child vitals section remains hidden
    await waitFor(() => {
      expect(
        container.querySelector('select[name="scoliosis"]'),
      ).not.toBeInTheDocument();
    });
  });

  it("shows child vitals section (Scoliosis, Pallor, Pubarche) for a pediatric DOB", async () => {
    // Given: the registration form is rendered
    const user = userEvent.setup();
    const { container } = renderPage();

    // When: a pediatric DOB (age < 18) is entered
    const dobInput = container.querySelector('input[name="dateOfBirth"]')!;
    await user.type(dobInput, dobYearsAgo(10));

    // Then: all three child vitals dropdowns are visible
    await waitFor(() => {
      expect(
        container.querySelector('select[name="scoliosis"]'),
      ).toBeInTheDocument();
      expect(
        container.querySelector('select[name="pallor"]'),
      ).toBeInTheDocument();
      expect(
        container.querySelector('select[name="pubarche"]'),
      ).toBeInTheDocument();
    });
  });

  it("hides child vitals section when DOB is changed from pediatric to adult", async () => {
    // Given: a pediatric DOB has been entered and child vitals are visible
    const user = userEvent.setup();
    const { container } = renderPage();
    const dobInput = container.querySelector('input[name="dateOfBirth"]')!;

    await user.type(dobInput, dobYearsAgo(10));
    await waitFor(() => {
      expect(
        container.querySelector('select[name="scoliosis"]'),
      ).toBeInTheDocument();
    });

    // When: the DOB is changed to an adult age
    await user.clear(dobInput);
    await user.type(dobInput, dobYearsAgo(25));

    // Then: the child vitals section is hidden
    await waitFor(() => {
      expect(
        container.querySelector('select[name="scoliosis"]'),
      ).not.toBeInTheDocument();
    });
  });

  it("does not show pubarcheAge field when pubarche is not yet selected", async () => {
    // Given: a pediatric DOB has been entered and child vitals are visible
    const user = userEvent.setup();
    const { container } = renderPage();

    // When: the DOB is set to a pediatric age but pubarche is not selected
    const dobInput = container.querySelector('input[name="dateOfBirth"]')!;
    await user.type(dobInput, dobYearsAgo(10));
    await waitFor(() => {
      expect(
        container.querySelector('select[name="pubarche"]'),
      ).toBeInTheDocument();
    });

    // Then: the pubarcheAge input is not visible
    expect(
      container.querySelector('input[name="pubarcheAge"]'),
    ).not.toBeInTheDocument();
  });

  it("shows pubarcheAge field when pubarche is set to Yes", async () => {
    // Given: a pediatric DOB has been entered and child vitals are visible
    const user = userEvent.setup();
    const { container } = renderPage();
    const dobInput = container.querySelector('input[name="dateOfBirth"]')!;
    await user.type(dobInput, dobYearsAgo(10));
    await waitFor(() => {
      expect(
        container.querySelector('select[name="pubarche"]'),
      ).toBeInTheDocument();
    });

    // When: pubarche is set to "Yes"
    await user.selectOptions(
      container.querySelector('select[name="pubarche"]')!,
      "yes",
    );

    // Then: the pubarcheAge input appears
    await waitFor(() => {
      expect(
        container.querySelector('input[name="pubarcheAge"]'),
      ).toBeInTheDocument();
    });
  });

  it("hides and clears pubarcheAge field when pubarche is changed from Yes to No", async () => {
    // Given: a pediatric patient with pubarche set to "Yes" and pubarcheAge visible
    const user = userEvent.setup();
    const { container } = renderPage();
    const dobInput = container.querySelector('input[name="dateOfBirth"]')!;
    await user.type(dobInput, dobYearsAgo(10));
    await waitFor(() => {
      expect(
        container.querySelector('select[name="pubarche"]'),
      ).toBeInTheDocument();
    });
    await user.selectOptions(
      container.querySelector('select[name="pubarche"]')!,
      "yes",
    );
    await waitFor(() => {
      expect(
        container.querySelector('input[name="pubarcheAge"]'),
      ).toBeInTheDocument();
    });
    await user.type(
      container.querySelector('input[name="pubarcheAge"]')!,
      "12",
    );

    // When: pubarche is changed to "No"
    await user.selectOptions(
      container.querySelector('select[name="pubarche"]')!,
      "no",
    );

    // Then: the pubarcheAge input is hidden
    await waitFor(() => {
      expect(
        container.querySelector('input[name="pubarcheAge"]'),
      ).not.toBeInTheDocument();
    });

    // And: switching back to "Yes" shows an empty pubarcheAge (value was cleared)
    await user.selectOptions(
      container.querySelector('select[name="pubarche"]')!,
      "yes",
    );
    await waitFor(() => {
      expect(
        container.querySelector<HTMLInputElement>('input[name="pubarcheAge"]')!
          .value,
      ).toBe("");
    });
  });

  it("shows an error when pubarcheAge exceeds the patient's age", async () => {
    // Given: a 10-year-old patient with pubarche set to "Yes"
    const user = userEvent.setup();
    const { container, findByText } = renderPage();
    const dobInput = container.querySelector('input[name="dateOfBirth"]')!;
    await user.type(dobInput, dobYearsAgo(10));
    await waitFor(() => {
      expect(
        container.querySelector('select[name="pubarche"]'),
      ).toBeInTheDocument();
    });
    await user.selectOptions(
      container.querySelector('select[name="pubarche"]')!,
      "yes",
    );
    await waitFor(() => {
      expect(
        container.querySelector('input[name="pubarcheAge"]'),
      ).toBeInTheDocument();
    });

    // When: a pubarche age greater than the patient's age is submitted
    await user.type(
      container.querySelector('input[name="pubarcheAge"]')!,
      "12",
    );
    await user.click(container.querySelector('button[type="submit"]')!);

    // Then: a validation error is shown and the patient is not created
    expect(
      await findByText("Pubarche Age cannot exceed patient's age (10)"),
    ).toBeInTheDocument();
    expect(
      mockTrpc.patientsRouter.create.useMutation.mock.results[0].value.mutate,
    ).not.toHaveBeenCalled();
  });
  it("blocks submitting a future date of birth", async () => {
    // Given: the registration form with tomorrow entered as the DOB
    const user = userEvent.setup();
    const { container, findByText } = renderPage();
    const dobInput = container.querySelector('input[name="dateOfBirth"]')!;
    await user.type(dobInput, dateDaysFromToday(1));

    // When: the form is submitted
    await user.click(container.querySelector('button[type="submit"]')!);

    // Then: a validation error is shown and the patient is not created
    expect(
      await findByText("Date of Birth cannot be in the future"),
    ).toBeInTheDocument();
    expect(
      mockTrpc.patientsRouter.create.useMutation.mock.results[0].value.mutate,
    ).not.toHaveBeenCalled();
  });
});
