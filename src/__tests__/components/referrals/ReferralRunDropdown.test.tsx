import { toast } from "sonner";
import userEvent from "@testing-library/user-event";
import { act, cleanup, render, screen } from "@testing-library/react";
import { Toaster } from "@/components/ui/sonner";
import { ReferralRunDropdown } from "@/components/referrals/ReferralRunDropdown";

// Hoisted so the mock factory and the tests share one typed object.
const { mockTrpc, listInvalidate, getByIdInvalidate } = vi.hoisted(() => {
  const listInvalidate = vi.fn();
  const getByIdInvalidate = vi.fn();
  return {
    listInvalidate,
    getByIdInvalidate,
    mockTrpc: {
      useUtils: vi.fn(() => ({
        referralRouter: {
          list: { invalidate: listInvalidate },
          getById: { invalidate: getByIdInvalidate },
        },
      })),
      referralRouter: {
        updateRun: { useMutation: vi.fn() },
      },
      referralRunsRouter: {
        list: { useQuery: vi.fn() },
      },
    },
  };
});

vi.mock("@/utils/trpc", () => ({ trpc: mockTrpc }));

const run = (
  id: number,
  date: string,
  time: string,
  isAcceptingNewReferrals = true,
) => ({
  id,
  date,
  time,
  isAcceptingNewReferrals,
  createdAt: new Date("2026-11-01"),
  updatedAt: new Date("2026-11-01"),
});

const RUNS = [
  run(1, "2026-12-08", "09:00:00"),
  run(2, "2026-12-08", "13:00:00"),
  run(3, "2026-06-02", "09:00:00", false),
  run(4, "2026-06-02", "13:00:00", false),
];

type MutationOptions = {
  onSuccess: () => Promise<void>;
  onError: () => void;
};

let mutate: ReturnType<typeof vi.fn>;
let mutationOptions: MutationOptions;

function mockMutation(isPending = false) {
  mockTrpc.referralRouter.updateRun.useMutation.mockImplementation(
    (options: MutationOptions) => {
      mutationOptions = options;
      return { mutate, isPending };
    },
  );
}

function renderDropdown(referralRunId: number | null = null) {
  return render(
    <>
      <ReferralRunDropdown referralId={7} referralRunId={referralRunId} />
      <Toaster />
    </>,
  );
}

const getSelect = () => screen.getByRole("combobox", { name: "Bus run" });
const optionLabels = () =>
  screen.getAllByRole("option").map((o) => o.textContent);

describe("ReferralRunDropdown", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    toast.dismiss();
    mutate = vi.fn();
    mockMutation();
    mockTrpc.referralRunsRouter.list.useQuery.mockReturnValue({ data: RUNS });
  });

  afterEach(() => {
    cleanup();
  });

  it("offers not scheduled and the active runs", () => {
    // Given - an unscheduled referral
    renderDropdown();
    // Then - only active runs can be picked, and Not scheduled is selected
    expect(getSelect()).toHaveValue("");
    expect(optionLabels()).toEqual([
      "Not scheduled",
      "Tue 8 Dec 2026 · 9:00 AM",
      "Tue 8 Dec 2026 · 1:00 PM",
    ]);
  });

  it("keeps the saved run when it has been deactivated", () => {
    // Given - a referral on a run from a past trip
    renderDropdown(3);
    // Then - that run still shows, marked inactive, and is selected
    expect(getSelect()).toHaveValue("3");
    expect(optionLabels()).toContain("Tue 2 Jun 2026 · 9:00 AM (inactive)");
    expect(optionLabels()).not.toContain("Tue 2 Jun 2026 · 1:00 PM (inactive)");
  });

  it("saves the picked run", async () => {
    // Given - an unscheduled referral
    renderDropdown();
    // When - the 1pm run is picked
    await userEvent.selectOptions(getSelect(), "Tue 8 Dec 2026 · 1:00 PM");
    // Then - the run id is sent as a number
    expect(mutate).toHaveBeenCalledWith({ id: 7, referralRunId: 2 });
  });

  it("clears the run when not scheduled is picked", async () => {
    // Given - a referral on the 9am run
    renderDropdown(1);
    // When - Not scheduled is picked
    await userEvent.selectOptions(getSelect(), "Not scheduled");
    // Then - null is sent
    expect(mutate).toHaveBeenCalledWith({ id: 7, referralRunId: null });
  });

  it("is disabled until the runs load", () => {
    // Given - the runs are still loading
    mockTrpc.referralRunsRouter.list.useQuery.mockReturnValue({
      data: undefined,
    });
    renderDropdown(1);
    // Then - it cannot be changed before the saved run can be shown
    expect(getSelect()).toBeDisabled();
  });

  it("is disabled while the update is saving", () => {
    // Given - an update is in flight
    mockMutation(true);
    renderDropdown();
    // Then - it cannot be changed again until it finishes
    expect(getSelect()).toBeDisabled();
  });

  it("refreshes referral queries and confirms on success", async () => {
    // Given - the dropdown for referral 7
    renderDropdown();
    // When - the update succeeds
    await act(() => mutationOptions.onSuccess());
    // Then - the list and this referral's detail are refetched and a toast shows
    expect(listInvalidate).toHaveBeenCalled();
    expect(getByIdInvalidate).toHaveBeenCalledWith({ id: 7 });
    expect(await screen.findByText("Bus run updated")).toBeInTheDocument();
  });

  it("shows an error toast when the update fails", async () => {
    // Given - the dropdown for referral 7
    renderDropdown();
    // When - the update fails
    act(() => mutationOptions.onError());
    // Then - the user is told it failed
    expect(
      await screen.findByText("Failed to update bus run"),
    ).toBeInTheDocument();
  });
});
