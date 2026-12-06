import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { trpc } from "@/utils/trpc";
import RegistrationPage from "@/components/scanFace/RegistrationPage";
import { useMachine } from "@/lib/machines/machine";
import {
  scanFaceFlowMachine,
  type ScanFaceState,
} from "@/lib/machines/scanFaceFlow";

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

// A village code is always selected so a valid form reaches the mutation.
vi.mock("@/lib/context/VillageCodeContext", () => ({
  useVillageCode: () => ({ selectedVillageCodeId: 1 }),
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
});

const PALLOR = /^Pallor/;
const VOICE_CHANGE = /^Voice Change/;
const PUBARCHE = /^Pubarche/;
const MENARCHE = /^Menarche/;
const THELARCHE = /^Thelarche/;
const PUBERTY_LABELS = [VOICE_CHANGE, PUBARCHE, MENARCHE, THELARCHE];

/** The form inside the Scan Face flow's `registering` state. */
function Harness({ photo }: { photo: string | null }) {
  const [state, send] = useMachine(scanFaceFlowMachine, (): ScanFaceState => ({
    kind: "registering",
    photo,
    busy: false,
    lastCreated: null,
  }));
  return state.kind === "registering" ? (
    <>
      <RegistrationPage state={state} send={send} />
      <button
        type="button"
        onClick={() =>
          send({ type: "captured", photo: "data:image/jpeg;base64,y" })
        }
      >
        Take test photo
      </button>
    </>
  ) : (
    <p>Left registration</p>
  );
}

function renderPage(photo: string | null = "data:image/jpeg;base64,x") {
  return render(<Harness photo={photo} />);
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

function queryYesNo(label: RegExp) {
  return screen.queryByRole("radiogroup", { name: label });
}

function queryScoliosis() {
  return screen.queryByRole("combobox", { name: /Scoliosis/ });
}

/** Picks an option from a Radix Select by its field label. */
async function selectFromDropdown(
  user: ReturnType<typeof userEvent.setup>,
  label: RegExp,
  optionName: string,
) {
  await user.click(screen.getByRole("combobox", { name: label }));
  await user.click(await screen.findByRole("option", { name: optionName }));
}

async function selectGender(
  user: ReturnType<typeof userEvent.setup>,
  gender: "male" | "female",
) {
  await selectFromDropdown(
    user,
    /Gender/,
    gender === "male" ? "Male" : "Female",
  );
}

/** Answers the yes/no radio group with the given label. */
async function answer(
  user: ReturnType<typeof userEvent.setup>,
  label: RegExp,
  option: "Yes" | "No",
) {
  await user.click(
    within(screen.getByRole("radiogroup", { name: label })).getByRole("radio", {
      name: option,
    }),
  );
}

/** Enters a pediatric DOB and the given gender, then waits for child vitals. */
async function setupPediatric(
  user: ReturnType<typeof userEvent.setup>,
  container: HTMLElement,
  gender: "male" | "female",
  age = 10,
) {
  await user.type(
    container.querySelector('input[name="dateOfBirth"]')!,
    dobYearsAgo(age),
  );
  await selectGender(user, gender);
  await waitFor(() => {
    expect(queryScoliosis()).toBeInTheDocument();
  });
}

describe("RegistrationPage — child vitals conditional visibility", () => {
  beforeEach(() => {
    mockTrpc.patientsRouter.create.useMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });
  });

  it("does not show child vitals section on initial render", () => {
    // Given: the registration form is rendered with no DOB entered
    const { container } = renderPage();

    // When: the form is displayed
    const dobInput = container.querySelector('input[name="dateOfBirth"]');

    // Then: the DOB field is present but child vitals fields are not
    expect(dobInput).toBeInTheDocument();
    expect(queryScoliosis()).not.toBeInTheDocument();
    expect(queryYesNo(PALLOR)).not.toBeInTheDocument();
    for (const label of PUBERTY_LABELS) {
      expect(queryYesNo(label)).not.toBeInTheDocument();
    }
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
      expect(queryScoliosis()).not.toBeInTheDocument();
    });
  });

  it("shows Scoliosis and Pallor but no puberty items for a pediatric DOB without gender", async () => {
    // Given: the registration form is rendered
    const user = userEvent.setup();
    const { container } = renderPage();

    // When: a pediatric DOB (age < 18) is entered and no gender is selected
    const dobInput = container.querySelector('input[name="dateOfBirth"]')!;
    await user.type(dobInput, dobYearsAgo(10));

    // Then: Scoliosis and Pallor are visible, with a prompt to select gender
    await waitFor(() => {
      expect(queryScoliosis()).toBeInTheDocument();
    });
    expect(queryYesNo(PALLOR)).toBeInTheDocument();
    expect(
      screen.getByText("Select a gender to screen for puberty."),
    ).toBeInTheDocument();
    for (const label of PUBERTY_LABELS) {
      expect(queryYesNo(label)).not.toBeInTheDocument();
    }
  });

  it("shows Voice Change and Pubarche for a male pediatric patient", async () => {
    // Given: the registration form is rendered
    const user = userEvent.setup();
    const { container } = renderPage();

    // When: a pediatric DOB and male gender are entered
    await setupPediatric(user, container, "male");

    // Then: only the male puberty items are visible
    expect(queryYesNo(VOICE_CHANGE)).toBeInTheDocument();
    expect(queryYesNo(PUBARCHE)).toBeInTheDocument();
    expect(queryYesNo(MENARCHE)).not.toBeInTheDocument();
    expect(queryYesNo(THELARCHE)).not.toBeInTheDocument();
  });

  it("shows Menarche and Thelarche for a female pediatric patient", async () => {
    // Given: the registration form is rendered
    const user = userEvent.setup();
    const { container } = renderPage();

    // When: a pediatric DOB and female gender are entered
    await setupPediatric(user, container, "female");

    // Then: only the female puberty items are visible
    expect(queryYesNo(MENARCHE)).toBeInTheDocument();
    expect(queryYesNo(THELARCHE)).toBeInTheDocument();
    expect(queryYesNo(VOICE_CHANGE)).not.toBeInTheDocument();
    expect(queryYesNo(PUBARCHE)).not.toBeInTheDocument();
  });

  it("clears male puberty answers when gender is switched to female and back", async () => {
    // Given: a male pediatric patient with pubarche answered "Yes"
    const user = userEvent.setup();
    const { container } = renderPage();
    await setupPediatric(user, container, "male");
    await answer(user, PUBARCHE, "Yes");

    // When: gender is switched to female and then back to male
    await selectGender(user, "female");
    await waitFor(() => {
      expect(queryYesNo(MENARCHE)).toBeInTheDocument();
    });
    await selectGender(user, "male");

    // Then: the earlier pubarche answer has been cleared
    await waitFor(() => {
      expect(queryYesNo(PUBARCHE)).toBeInTheDocument();
    });
    for (const radio of within(queryYesNo(PUBARCHE)!).getAllByRole("radio")) {
      expect(radio).not.toBeChecked();
    }
  });

  it("hides child vitals section when DOB is changed from pediatric to adult", async () => {
    // Given: a pediatric DOB has been entered and child vitals are visible
    const user = userEvent.setup();
    const { container } = renderPage();
    const dobInput = container.querySelector('input[name="dateOfBirth"]')!;

    await user.type(dobInput, dobYearsAgo(10));
    await waitFor(() => {
      expect(queryScoliosis()).toBeInTheDocument();
    });

    // When: the DOB is changed to an adult age
    await user.clear(dobInput);
    await user.type(dobInput, dobYearsAgo(25));

    // Then: the child vitals section is hidden
    await waitFor(() => {
      expect(queryScoliosis()).not.toBeInTheDocument();
    });
  });

  it("does not show pubarcheAge field when pubarche is not yet answered", async () => {
    // Given: the registration form is rendered
    const user = userEvent.setup();
    const { container } = renderPage();

    // When: a male pediatric patient is entered but pubarche is not answered
    await setupPediatric(user, container, "male");

    // Then: the pubarcheAge input is not visible
    expect(
      container.querySelector('input[name="pubarcheAge"]'),
    ).not.toBeInTheDocument();
  });

  it("shows pubarcheAge field when pubarche is set to Yes", async () => {
    // Given: a male pediatric patient
    const user = userEvent.setup();
    const { container } = renderPage();
    await setupPediatric(user, container, "male");

    // When: pubarche is set to "Yes"
    await answer(user, PUBARCHE, "Yes");

    // Then: the pubarcheAge input appears
    await waitFor(() => {
      expect(
        container.querySelector('input[name="pubarcheAge"]'),
      ).toBeInTheDocument();
    });
  });

  it("shows menarcheAge field when menarche is set to Yes", async () => {
    // Given: a female pediatric patient
    const user = userEvent.setup();
    const { container } = renderPage();
    await setupPediatric(user, container, "female", 14);
    expect(
      container.querySelector('input[name="menarcheAge"]'),
    ).not.toBeInTheDocument();

    // When: menarche is set to "Yes"
    await answer(user, MENARCHE, "Yes");

    // Then: the menarcheAge input appears
    await waitFor(() => {
      expect(
        container.querySelector('input[name="menarcheAge"]'),
      ).toBeInTheDocument();
    });
  });

  it("hides and clears pubarcheAge field when pubarche is changed from Yes to No", async () => {
    // Given: a male pediatric patient with pubarche set to "Yes" and pubarcheAge visible
    const user = userEvent.setup();
    const { container } = renderPage();
    await setupPediatric(user, container, "male");
    await answer(user, PUBARCHE, "Yes");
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
    await answer(user, PUBARCHE, "No");

    // Then: the pubarcheAge input is hidden
    await waitFor(() => {
      expect(
        container.querySelector('input[name="pubarcheAge"]'),
      ).not.toBeInTheDocument();
    });

    // And: switching back to "Yes" shows an empty pubarcheAge (value was cleared)
    await answer(user, PUBARCHE, "Yes");
    await waitFor(() => {
      expect(
        container.querySelector<HTMLInputElement>('input[name="pubarcheAge"]')!
          .value,
      ).toBe("");
    });
  });

  it("shows an error when pubarcheAge exceeds the patient's age", async () => {
    // Given: a 10-year-old male patient with pubarche set to "Yes"
    const user = userEvent.setup();
    const { container, findByText } = renderPage();
    await setupPediatric(user, container, "male");
    await answer(user, PUBARCHE, "Yes");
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

  it("submits untouched child vitals as not assessed instead of empty strings or false", async () => {
    // Given: a male pediatric patient with all required fields filled in
    const user = userEvent.setup();
    const { container } = renderPage();
    await setupPediatric(user, container, "male");
    for (const [name, value] of [
      ["name", "Test Child"],
      ["identificationNumber", "ID123"],
      ["contactNo", "12345678"],
      ["drugAllergy", "None"],
    ]) {
      await user.type(container.querySelector(`input[name="${name}"]`)!, value);
    }

    // When: the form is submitted without touching any child vitals field
    await user.click(container.querySelector('button[type="submit"]')!);

    // Then: every child vitals field is sent as undefined (not assessed)
    const mutate =
      mockTrpc.patientsRouter.create.useMutation.mock.results[0].value.mutate;
    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
    const payload = mutate.mock.calls[0][0];
    for (const field of [
      "scoliosis",
      "pallor",
      "voiceChange",
      "voiceChangeAge",
      "pubarche",
      "pubarcheAge",
      "menarche",
      "thelarche",
    ]) {
      expect(payload[field]).toBeUndefined();
    }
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

  it("blocks submitting without the required demographics fields", async () => {
    // Given: the registration form is rendered but left blank
    const user = userEvent.setup();
    const { container, findByText } = renderPage();

    // When: the form is submitted
    await user.click(container.querySelector('button[type="submit"]')!);

    // Then: the same validation messages as the edit form are shown
    expect(await findByText("Missing Name!")).toBeInTheDocument();
    expect(
      await findByText("Missing Identification Number!"),
    ).toBeInTheDocument();
    expect(await findByText("Missing Contact Number!")).toBeInTheDocument();
    expect(await findByText("Missing Gender!")).toBeInTheDocument();
    expect(await findByText("Missing Drug Allergy!")).toBeInTheDocument();
    expect(await findByText("Missing Date of Birth!")).toBeInTheDocument();
    expect(
      mockTrpc.patientsRouter.create.useMutation.mock.results[0].value.mutate,
    ).not.toHaveBeenCalled();
  });

  it("shows the registered patient with a link to their record", async () => {
    // Given: creating the patient succeeds and returns the new record
    let onSuccess:
      | ((created: { id: number; name: string }) => void)
      | undefined;
    const mutate = vi.fn(() => onSuccess?.({ id: 42, name: "Ada Lovelace" }));
    mockTrpc.patientsRouter.create.useMutation.mockImplementation(
      (options: { onSuccess: typeof onSuccess }) => {
        onSuccess = options.onSuccess;
        return { mutate, isPending: false };
      },
    );
    const user = userEvent.setup();
    const { container } = renderPage();
    for (const [name, value] of [
      ["name", "Ada Lovelace"],
      ["identificationNumber", "ID42"],
      ["contactNo", "12345678"],
      ["drugAllergy", "None"],
      ["dateOfBirth", "1990-01-01"],
    ]) {
      await user.type(container.querySelector(`input[name="${name}"]`)!, value);
    }
    await selectGender(user, "female");

    // When: the form is submitted
    await user.click(
      screen.getByRole("button", { name: "Create New Patient" }),
    );

    // Then: a confirmation names the patient and links to their record
    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("0042")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open record" })).toHaveAttribute(
      "href",
      "/patient/42",
    );
  });
});

describe("RegistrationPage — while creating", () => {
  async function fillAdult(
    user: ReturnType<typeof userEvent.setup>,
    container: HTMLElement,
  ) {
    for (const [name, value] of [
      ["name", "Ada Lovelace"],
      ["identificationNumber", "ID42"],
      ["contactNo", "12345678"],
      ["drugAllergy", "None"],
      ["dateOfBirth", "1990-01-01"],
    ]) {
      await user.type(container.querySelector(`input[name="${name}"]`)!, value);
    }
    await selectGender(user, "female");
  }

  it("blocks Match Instead and a second submit until the request settles (regression)", async () => {
    // Given: the create request never answers
    const mutate = vi.fn();
    mockTrpc.patientsRouter.create.useMutation.mockReturnValue({
      mutate,
      isPending: false,
    });
    const user = userEvent.setup();
    const { container } = renderPage();
    await fillAdult(user, container);

    // When: the form is submitted twice
    const submit = screen.getByRole("button", { name: "Create New Patient" });
    await user.click(submit);
    await user.click(submit);

    // Then: one request, and the mode cannot be left while it runs
    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
    expect(
      screen.getByRole("button", { name: "Creating new patient..." }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Match Instead" }),
    ).toBeDisabled();
  });

  it("clears the last registered banner when the next attempt starts (regression)", async () => {
    // Given: one patient was registered, and the next request will fail
    let options: {
      onSuccess: (created: { id: number; name: string }) => void;
      onError: (error: unknown) => void;
    };
    let fail = false;
    const mutate = vi.fn(() =>
      fail
        ? options.onError(new Error("boom"))
        : options.onSuccess({ id: 42, name: "Ada Lovelace" }),
    );
    mockTrpc.patientsRouter.create.useMutation.mockImplementation(
      (o: typeof options) => {
        options = o;
        return { mutate, isPending: false };
      },
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    const user = userEvent.setup();
    const { container } = renderPage();
    await fillAdult(user, container);
    await user.click(
      screen.getByRole("button", { name: "Create New Patient" }),
    );
    expect(await screen.findByText("0042")).toBeInTheDocument();

    // When: a new photo is taken and the next registration fails
    fail = true;
    await user.click(screen.getByRole("button", { name: "Take test photo" }));
    await fillAdult(user, container);
    await user.click(
      screen.getByRole("button", { name: "Create New Patient" }),
    );

    // Then: the old banner is gone, so it cannot be read as this attempt's result
    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(2));
    expect(screen.queryByText("0042")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Create New Patient" }),
    ).toBeEnabled();
  });
});
