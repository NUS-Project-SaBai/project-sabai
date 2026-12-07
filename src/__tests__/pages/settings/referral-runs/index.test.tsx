import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ReferralRunsPage from "@/pages/settings/referral-runs";
import { trpc } from "@/utils/trpc";
import {
  assertBreadcrumbs,
  assertLoadingSpinner,
  assertTableContents,
  findToast,
} from "@/__tests__/utils/helper-functions";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";

const MORNING_RUN = {
  id: 1,
  date: "2026-12-08",
  time: "09:00:00",
  isAcceptingNewReferrals: true,
  createdAt: new Date("2026-11-01"),
  updatedAt: new Date("2026-11-01"),
};

const AFTERNOON_RUN = {
  id: 2,
  date: "2026-12-08",
  time: "13:00:00",
  isAcceptingNewReferrals: false,
  createdAt: new Date("2026-11-01"),
  updatedAt: new Date("2026-11-01"),
};

const mockRuns = [MORNING_RUN, AFTERNOON_RUN];

const MORNING_LABEL = "Tue 8 Dec 2026 9:00 AM";

// Today, for the past-date checks: a week before the runs above.
const TODAY_ISO = "2026-12-01";
const YESTERDAY = "2026-11-30";

const { mockTodayIso } = vi.hoisted(() => ({
  mockTodayIso: vi.fn(() => "2026-12-01"),
}));

vi.mock("@/lib/utils/date", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/utils/date")>();
  return {
    ...actual,
    todayIso: () => mockTodayIso(),
    isPastDate: (iso: string) => iso < mockTodayIso(),
  };
});

vi.mock("@/utils/trpc", () => ({
  trpc: {
    useUtils: vi.fn(() => ({
      referralRunsRouter: {
        list: {
          invalidate: vi.fn(),
        },
      },
    })),
    referralRunsRouter: {
      list: { useQuery: vi.fn() },
      createDay: { useMutation: vi.fn() },
      update: { useMutation: vi.fn() },
      delete: { useMutation: vi.fn() },
    },
  },
}));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockTrpc = trpc as any;

type MutationError = { message: string; data?: { code: string } };

// Makes a mutation hook call the given callback as soon as mutate() is called.
function mockMutationCalling(
  hook: "createDay" | "update" | "delete",
  callback: "onSuccess" | "onError",
  error: MutationError = { message: "db error" },
) {
  const mutate = vi.fn();
  mockTrpc.referralRunsRouter[hook].useMutation.mockImplementation(
    (opts: {
      onSuccess?: () => void;
      onError?: (err: MutationError) => void;
    }) => ({
      mutate: vi.fn((input) => {
        mutate(input);
        if (callback === "onSuccess") opts.onSuccess?.();
        else opts.onError?.(error);
      }),
      isPending: false,
    }),
  );
  return mutate;
}

function renderPage() {
  return render(
    <>
      <ReferralRunsPage />
      <Toaster toastOptions={{ duration: 100 }} />
    </>,
  );
}

async function startEditingFirstRow(user: ReturnType<typeof userEvent.setup>) {
  const [firstRow] = screen.getAllByRole("row").slice(1);
  await user.click(within(firstRow).getByRole("button", { name: "Edit" }));
  return firstRow;
}

describe("ReferralRunsPage", () => {
  beforeEach(() => {
    toast.dismiss();
    mockTodayIso.mockReturnValue(TODAY_ISO);

    for (const hook of ["createDay", "update", "delete"] as const) {
      mockTrpc.referralRunsRouter[hook].useMutation.mockReturnValue({
        mutate: vi.fn(),
        isPending: false,
      });
    }

    mockTrpc.referralRunsRouter.list.useQuery.mockReturnValue({
      data: mockRuns,
      isLoading: false,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("renders page title and breadcrumbs", () => {
    render(<ReferralRunsPage />);

    expect(
      screen.getByRole("heading", { name: "Referral Runs" }),
    ).toBeInTheDocument();
    assertBreadcrumbs(["Home", "Settings", "Referral Runs"]);
  });

  it("displays loading state", () => {
    mockTrpc.referralRunsRouter.list.useQuery.mockReturnValue({
      data: undefined,
      isLoading: true,
    });

    render(<ReferralRunsPage />);

    assertLoadingSpinner("Loading referral runs...");
  });

  it("displays an empty message when there are no runs", () => {
    mockTrpc.referralRunsRouter.list.useQuery.mockReturnValue({
      data: [],
      isLoading: false,
    });

    render(<ReferralRunsPage />);

    expect(
      screen.getByText(
        "No referral runs found. Add a clinic day to get started.",
      ),
    ).toBeInTheDocument();
  });

  it("displays runs with their local date and time", () => {
    render(<ReferralRunsPage />);

    assertTableContents(screen.getByRole("table"), [
      ["Date", "Time", "Active", "Actions"],
      ["Tue 8 Dec 2026", "9:00 AM", "", "EditDelete"],
      ["Tue 8 Dec 2026", "1:00 PM", "", "EditDelete"],
    ]);
    expect(
      screen.getByRole("checkbox", { name: `${MORNING_LABEL} is active` }),
    ).toBeChecked();
    expect(
      screen.getByRole("checkbox", {
        name: "Tue 8 Dec 2026 1:00 PM is active",
      }),
    ).not.toBeChecked();
  });

  it("edits a run's date, time and active flag", async () => {
    const user = userEvent.setup();
    const mutate = mockMutationCalling("update", "onSuccess");
    renderPage();

    const row = await startEditingFirstRow(user);
    fireEvent.change(screen.getByLabelText(`${MORNING_LABEL} date`), {
      target: { value: "2026-12-09" },
    });
    fireEvent.change(screen.getByLabelText(`${MORNING_LABEL} time`), {
      target: { value: "09:30" },
    });
    await user.click(
      screen.getByRole("checkbox", { name: `${MORNING_LABEL} is active` }),
    );
    await user.click(within(row).getByRole("button", { name: "Save" }));

    expect(mutate).toHaveBeenCalledWith({
      id: MORNING_RUN.id,
      date: "2026-12-09",
      time: "09:30",
      isAcceptingNewReferrals: false,
    });
    expect(await findToast()).toHaveTextContent("Successfully updated!",
    );
  });

  it("rejects a save when nothing has changed", async () => {
    const user = userEvent.setup();
    const mutate = mockMutationCalling("update", "onSuccess");
    renderPage();

    const row = await startEditingFirstRow(user);
    await user.click(within(row).getByRole("button", { name: "Save" }));

    expect(await findToast()).toHaveTextContent("No form field changed!",
    );
    expect(mutate).not.toHaveBeenCalled();
  });

  it("won't move a run onto a past day", async () => {
    const user = userEvent.setup();
    const mutate = mockMutationCalling("update", "onSuccess");
    renderPage();

    const row = await startEditingFirstRow(user);
    fireEvent.change(screen.getByLabelText(`${MORNING_LABEL} date`), {
      target: { value: YESTERDAY },
    });
    await user.click(within(row).getByRole("button", { name: "Save" }));

    expect(
      await within(row).findByText("Run date cannot be in the past"),
    ).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });

  it("still edits a run that has already left, keeping its date", async () => {
    // The morning run left yesterday
    mockTodayIso.mockReturnValue("2026-12-09");
    const user = userEvent.setup();
    const mutate = mockMutationCalling("update", "onSuccess");
    renderPage();

    const row = await startEditingFirstRow(user);
    await user.click(
      screen.getByRole("checkbox", { name: `${MORNING_LABEL} is active` }),
    );
    await user.click(within(row).getByRole("button", { name: "Save" }));

    expect(mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        date: MORNING_RUN.date,
        isAcceptingNewReferrals: false,
      }),
    );
  });

  it("shows the server's message when a run is moved onto a taken slot", async () => {
    const user = userEvent.setup();
    mockMutationCalling("update", "onError", {
      message: "A run already exists at this date and time.",
      data: { code: "CONFLICT" },
    });
    renderPage();

    const row = await startEditingFirstRow(user);
    fireEvent.change(screen.getByLabelText(`${MORNING_LABEL} time`), {
      target: { value: "13:00" },
    });
    await user.click(within(row).getByRole("button", { name: "Save" }));

    expect(await findToast()).toHaveTextContent("A run already exists at this date and time.",
    );
  });

  it("deletes the run on confirm", async () => {
    const user = userEvent.setup();
    const mutate = mockMutationCalling("delete", "onSuccess");
    renderPage();

    const [firstRow] = screen.getAllByRole("row").slice(1);
    await user.click(within(firstRow).getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText("Tue 8 Dec 2026")).toBeInTheDocument();
    expect(within(dialog).getByText("9:00 AM")).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole("button", { name: "Delete Run" }),
    );

    expect(mutate).toHaveBeenCalledWith({ id: MORNING_RUN.id });
    expect(await findToast()).toHaveTextContent("Successfully deleted.",
    );
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("tells the user to deactivate a run that still has referrals", async () => {
    const user = userEvent.setup();
    const message =
      "This run still has referrals scheduled on it. Deactivate it instead.";
    mockMutationCalling("delete", "onError", {
      message,
      data: { code: "CONFLICT" },
    });
    renderPage();

    const [firstRow] = screen.getAllByRole("row").slice(1);
    await user.click(within(firstRow).getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Delete Run" }),
    );

    expect(await findToast()).toHaveTextContent(message);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("shows a generic message for unexpected delete errors", async () => {
    const user = userEvent.setup();
    mockMutationCalling("delete", "onError");
    renderPage();

    const [firstRow] = screen.getAllByRole("row").slice(1);
    await user.click(within(firstRow).getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Delete Run" }),
    );

    expect(await findToast()).toHaveTextContent("Unable to delete referral run.",
    );
  });

  it("adds a clinic day from the modal", async () => {
    const user = userEvent.setup();
    const mutate = mockMutationCalling("createDay", "onSuccess");
    renderPage();

    await user.click(screen.getByRole("button", { name: "Add Clinic Day" }));
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(/Creates a run at 9:00 AM and 1:00 PM/),
    ).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText(/Date/), {
      target: { value: "2026-12-10" },
    });
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(mutate).toHaveBeenCalledWith({ date: "2026-12-10" });
    expect(await findToast()).toHaveTextContent("Clinic day added!",
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("requires a date in the add modal", async () => {
    const user = userEvent.setup();
    const mutate = mockMutationCalling("createDay", "onSuccess");
    render(<ReferralRunsPage />);

    await user.click(screen.getByRole("button", { name: "Add Clinic Day" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(
      await within(dialog).findByText(/Enter a valid date/),
    ).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });

  it("won't add a clinic day in the past", async () => {
    const user = userEvent.setup();
    const mutate = mockMutationCalling("createDay", "onSuccess");
    render(<ReferralRunsPage />);

    await user.click(screen.getByRole("button", { name: "Add Clinic Day" }));
    const dialog = await screen.findByRole("dialog");
    const dateInput = within(dialog).getByLabelText(/Date/);
    // The picker greys out past days...
    expect(dateInput).toHaveAttribute("min", "2026-12-01");
    // ...and a typed-in one is still rejected
    fireEvent.change(dateInput, { target: { value: YESTERDAY } });
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(
      await within(dialog).findByText("Run date cannot be in the past"),
    ).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });

  it("shows the server's message when the day already has all its runs", async () => {
    const user = userEvent.setup();
    mockMutationCalling("createDay", "onError", {
      message: "This day already has all of its runs.",
      data: { code: "CONFLICT" },
    });
    renderPage();

    await user.click(screen.getByRole("button", { name: "Add Clinic Day" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Date/), {
      target: { value: "2026-12-08" },
    });
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(await findToast()).toHaveTextContent("This day already has all of its runs.",
    );
  });
});
