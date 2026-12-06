import { useState } from "react";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { NextRouter } from "next/router";
import { useRouter } from "next/router";
import ReferralsPage from "@/pages/referrals";
import {
  assertBreadcrumbs,
  assertLoadingSpinner,
  pickOption,
} from "@/__tests__/utils/helper-functions";

vi.mock("next/router", () => ({
  useRouter: vi.fn(),
}));

// Hoisted so the mock factory and the tests share one typed object.
const mockTrpc = vi.hoisted(() => ({
  useUtils: vi.fn(() => ({
    referralRouter: {
      list: { invalidate: vi.fn() },
      getById: { invalidate: vi.fn() },
    },
  })),
  referralRouter: {
    list: { useQuery: vi.fn() },
    updateState: { useMutation: vi.fn() },
    updateRun: { useMutation: vi.fn() },
  },
  referralRunsRouter: {
    list: { useQuery: vi.fn() },
  },
  referralPartnersRouter: {
    list: { useQuery: vi.fn() },
  },
}));

vi.mock("@/utils/trpc", () => ({ trpc: mockTrpc }));

const BASE_REFERRAL = {
  referralSummary: null,
  referralNotes: null,
  referralState: "New",
  referralOutcome: null,
  doctorId: "user-1",
  villageCodeId: 1,
  villageCode: "SB",
  villageColorHex: "#C0392B",
  referredToId: null,
  referredToName: null,
  referralRunId: null,
  runDate: null,
  runTime: null,
};

const ALICE = {
  ...BASE_REFERRAL,
  id: 11,
  referredFor: "Chronic",
  referralSummary: "Chest X-ray",
  referralNotes: "Follow up",
  referredToId: "partner-calmette",
  referredToName: "Calmette Hospital",
  consultId: 5,
  createdAt: new Date("2026-10-12T09:00:00"),
  consultDate: new Date("2026-10-12T08:30:00"),
  patientId: 12,
  patientName: "Alice Tan",
  patientImagePublicId: "p/alice",
  patientImageUrl: "https://img/p/alice",
};

const BOB = {
  ...BASE_REFERRAL,
  id: 10,
  referredFor: "Acute",
  referralState: "Seen",
  consultId: 4,
  createdAt: new Date("2026-10-11T09:00:00"),
  consultDate: new Date("2026-10-11T08:30:00"),
  patientId: 34,
  patientName: "Bob Lim",
  patientImagePublicId: "p/bob",
  patientImageUrl: "https://img/p/bob",
  villageCodeId: 2,
  villageCode: "PC",
  villageColorHex: "#2E86C1",
};

const MOCK_REFERRALS = [ALICE, BOB];

const MORNING_RUN = {
  referralRunId: 1,
  runDate: "2026-12-08",
  runTime: "09:00:00",
};
const AFTERNOON_RUN = {
  referralRunId: 2,
  runDate: "2026-12-08",
  runTime: "13:00:00",
};
const NEXT_DAY_RUN = {
  referralRunId: 3,
  runDate: "2026-12-09",
  runTime: "09:00:00",
};

// Alice is referred three times: twice on day one, once on day two. Bob has
// no run yet. Bob's earlier referral is completed, so it needs no run.
const SCHEDULED_REFERRALS = [
  { ...ALICE, id: 21, referredFor: "Eyes", ...NEXT_DAY_RUN },
  { ...ALICE, id: 20, referredFor: "Ears", ...AFTERNOON_RUN },
  { ...ALICE, id: 11, ...MORNING_RUN },
  BOB,
  {
    ...BOB,
    id: 9,
    referredFor: "Dental",
    referralState: "Completed",
    ...MORNING_RUN,
  },
];

const replace = vi.fn();

function mockRouter(query: Record<string, string> = {}) {
  vi.mocked(useRouter).mockReturnValue({
    pathname: "/referrals",
    query,
    replace,
  } as unknown as ReturnType<typeof useRouter>);
}

function mockList(result: Record<string, unknown>) {
  mockTrpc.referralRouter.list.useQuery.mockReturnValue({
    data: undefined,
    isLoading: false,
    isError: false,
    ...result,
  });
}

/** The page with a router whose query follows `replace`, as in the app. */
function RoutedPage({
  initialQuery = {},
}: {
  initialQuery?: Record<string, string>;
}) {
  const [query, setQuery] = useState(initialQuery);
  const router = {
    pathname: "/referrals",
    query,
    isReady: true,
    replace: async (url: {
      pathname?: string;
      query: Record<string, string>;
    }) => {
      setQuery(url.query);
      return true;
    },
  } as unknown as NextRouter;
  // The page reads `useRouter()`, not RouterContext — keep the mock in sync.
  vi.mocked(useRouter).mockReturnValue(router);
  return <ReferralsPage />;
}

function getBodyRows() {
  const table = screen.getByRole("table");
  return within(table).getAllByRole("row").slice(1);
}

describe("ReferralsPage", () => {
  beforeEach(() => {
    mockRouter();
    for (const mutation of ["updateState", "updateRun"] as const) {
      mockTrpc.referralRouter[mutation].useMutation.mockReturnValue({
        mutate: vi.fn(),
        isPending: false,
      });
    }
    mockTrpc.referralRunsRouter.list.useQuery.mockReturnValue({ data: [] });
    mockTrpc.referralPartnersRouter.list.useQuery.mockReturnValue({
      data: [{ id: "partner-calmette", createdAt: new Date("2026-01-01") }],
    });
    mockList({ data: MOCK_REFERRALS });
  });

  it("renders the title and breadcrumbs", () => {
    // Given - the referrals page is opened
    render(<RoutedPage />);
    // Then - the title and Home / Referrals breadcrumbs show
    expect(
      screen.getByRole("heading", { name: "Referrals" }),
    ).toBeInTheDocument();
    assertBreadcrumbs(["Home", "Referrals"]);
  });

  it("shows a loading spinner while referrals load", () => {
    // Given - the referral list is still loading
    mockList({ isLoading: true });
    render(<RoutedPage />);
    // Then - a loading spinner shows
    assertLoadingSpinner("Loading referrals...");
  });

  it("shows an error message when loading fails", () => {
    // Given - the referral list failed to load
    mockList({ isError: true });
    render(<RoutedPage />);
    // Then - an error message shows
    expect(
      screen.getByText("Referrals could not be loaded."),
    ).toBeInTheDocument();
  });

  it("explains where referrals come from when there are none", () => {
    // Given - there are no referrals yet
    mockList({ data: [] });
    render(<RoutedPage />);
    // Then - the empty state says referrals come from consults
    expect(
      screen.getByText(
        "No referrals yet. Referrals made during consults will appear here.",
      ),
    ).toBeInTheDocument();
  });

  it("lists each referral as a row that opens the referral", () => {
    // Given - two referrals exist
    render(<RoutedPage />);
    // Then - each gets a row with patient code, name and referral reason, and
    // the row itself links to the referral's details
    const rows = getBodyRows();
    expect(rows).toHaveLength(2);

    const first = within(rows[0]);
    expect(first.getByText("SB0012")).toBeInTheDocument();
    expect(first.getByText("Alice Tan")).toBeInTheDocument();
    expect(first.getByText("Chronic")).toBeInTheDocument();
    expect(first.getByText("Follow up")).toBeInTheDocument();
    expect(
      first.getByRole("link", { name: /^Open referral for\s*Alice Tan/ }),
    ).toHaveAttribute("href", "/referrals/11");
    expect(
      first.queryByRole("link", { name: "Referral Details" }),
    ).not.toBeInTheDocument();
  });

  it("keeps a PDF link and a status dropdown on each row", () => {
    // Given - two referrals exist
    render(<RoutedPage />);
    // Then - the row's compact actions open the PDF and change the status
    const first = within(getBodyRows()[0]);
    const pdfLink = first.getByRole("link", { name: "View Referral PDF" });
    expect(pdfLink).toHaveAttribute("href", "/api/referrals/11/pdf");
    expect(pdfLink).toHaveAttribute("target", "_blank");
    expect(
      first.getByRole("combobox", {
        name: "Referral status for Alice Tan",
      }),
    ).toHaveTextContent("New");
    expect(
      within(getBodyRows()[1]).getByRole("combobox", {
        name: "Referral status for Bob Lim",
      }),
    ).toHaveTextContent("Seen");
  });

  it("shows a phone card per referral that links to it", () => {
    // Given - two referrals exist
    render(<RoutedPage />);
    // Then - the phone list has a card per referral with the same link and actions
    const cards = within(
      screen.getByRole("list", { name: "Referrals" }),
    ).getAllByRole("listitem");
    expect(cards).toHaveLength(2);
    const second = within(cards[1]);
    expect(
      second.getByRole("link", { name: /^Open referral for\s*Bob Lim/ }),
    ).toHaveAttribute("href", "/referrals/10");
    expect(
      second.getByRole("combobox", { name: "Referral status for Bob Lim" }),
    ).toHaveTextContent("Seen");
    expect(
      second.getByRole("link", { name: "View Referral PDF" }),
    ).toHaveAttribute("href", "/api/referrals/10/pdf");
  });

  it("counts referrals by status and filters the list by one", async () => {
    // Given - one New and one Seen referral
    const user = userEvent.setup();
    render(<RoutedPage />);
    const filter = within(
      screen.getByRole("group", { name: "Filter by status" }),
    );
    expect(filter.getByRole("button", { name: /^All/ })).toHaveTextContent(
      "All22 not completed",
    );
    expect(filter.getByRole("button", { name: /^New/ })).toHaveTextContent(
      "New1",
    );
    expect(
      filter.getByRole("button", { name: /^Completed/ }),
    ).toHaveTextContent("Completed0");

    // When - the Seen cell is picked
    await user.click(filter.getByRole("button", { name: /^Seen/ }));

    // Then - only the Seen referral is listed
    expect(filter.getByRole("button", { name: /^Seen/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      screen.getByRole("heading", { name: "Seen referrals" }),
    ).toBeInTheDocument();
    const rows = getBodyRows();
    expect(rows).toHaveLength(1);
    expect(within(rows[0]).getByText("Bob Lim")).toBeInTheDocument();

    // When - a status with no referrals is picked
    await user.click(filter.getByRole("button", { name: /^Completed/ }));

    // Then - the list says there are none
    expect(
      within(screen.getByRole("table")).getByText("No completed referrals."),
    ).toBeInTheDocument();
  });

  it("reads the status filter from the URL, so it survives navigation", () => {
    render(<RoutedPage initialQuery={{ status: "Seen" }} />);

    expect(
      screen.getByRole("heading", { name: "Seen referrals" }),
    ).toBeInTheDocument();
    const rows = getBodyRows();
    expect(rows).toHaveLength(1);
    expect(within(rows[0]).getByText("Bob Lim")).toBeInTheDocument();
  });

  it("keeps a row whose status was just changed under the current filter", async () => {
    // Given - the New filter, and a status change that succeeds
    let onSuccess: (() => void) | undefined;
    mockTrpc.referralRouter.updateState.useMutation.mockImplementation(
      (options: { onSuccess: () => void }) => {
        onSuccess = options.onSuccess;
        return { mutate: vi.fn(), isPending: false };
      },
    );
    const user = userEvent.setup();
    render(<RoutedPage initialQuery={{ status: "New" }} />);
    const [row] = getBodyRows();

    // When - Alice's referral is marked Seen and the list refreshes
    await pickOption(
      user,
      within(row).getByRole("combobox", {
        name: "Referral status for Alice Tan",
      }),
      "Seen",
    );
    mockList({
      data: MOCK_REFERRALS.map((referral) =>
        referral.id === 11 ? { ...referral, referralState: "Seen" } : referral,
      ),
    });
    await act(async () => onSuccess?.());

    // Then - the row stays on screen (showing Seen) until the filter changes
    const rows = getBodyRows();
    expect(rows).toHaveLength(1);
    expect(within(rows[0]).getByText("Alice Tan")).toBeInTheDocument();
  });
});
