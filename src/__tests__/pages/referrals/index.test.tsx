import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ReferralsPage from "@/pages/referrals";
import {
  assertBreadcrumbs,
  assertLoadingSpinner,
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

function getBodyRows(container: HTMLElement = document.body) {
  const table = within(container).getByRole("table");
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
    render(<ReferralsPage />);
    // Then - the title and Home / Referrals breadcrumbs show
    expect(
      screen.getByRole("heading", { name: "Referrals" }),
    ).toBeInTheDocument();
    assertBreadcrumbs(["Home", "Referrals"]);
  });

  it("shows a loading spinner while referrals load", () => {
    // Given - the referral list is still loading
    mockList({ isLoading: true });
    render(<ReferralsPage />);
    // Then - a loading spinner shows
    assertLoadingSpinner("Loading referrals...");
  });

  it("shows an error message when loading fails", () => {
    // Given - the referral list failed to load
    mockList({ isError: true });
    render(<ReferralsPage />);
    // Then - an error message shows
    expect(screen.getByText("An error has occurred!")).toBeInTheDocument();
  });

  it("explains where referrals come from when there are none", () => {
    // Given - there are no referrals yet
    mockList({ data: [] });
    render(<ReferralsPage />);
    // Then - the empty state says referrals come from consults
    expect(
      screen.getByText(
        "No referrals yet. Referrals made during consults will appear here.",
      ),
    ).toBeInTheDocument();
  });

  it("lists each referral as a row that opens the referral", () => {
    // Given - two referrals exist
    render(<ReferralsPage />);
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
    render(<ReferralsPage />);
    // Then - the row's compact actions open the PDF and change the status
    const first = within(getBodyRows()[0]);
    const pdfLink = first.getByRole("link", { name: "View Referral PDF" });
    expect(pdfLink).toHaveAttribute("href", "/api/referrals/11/pdf");
    expect(pdfLink).toHaveAttribute("target", "_blank");
    expect(
      first.getByRole("combobox", {
        name: "Referral status for Alice Tan",
      }),
    ).toHaveValue("New");
    expect(first.getByRole("combobox", { name: "Bus run" })).toHaveValue("");

    // And - a referral not sent anywhere yet says so
    expect(within(rows[1]).getByText("Not chosen yet")).toBeInTheDocument();
  });

  describe("view toggle", () => {
    it("shows the list view by default", () => {
      // Given - the page is opened with no view in the URL
      render(<ReferralsPage />);
      // Then - List is pressed and no run groups show
      expect(screen.getByRole("button", { name: "List" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      expect(
        screen.getByRole("button", { name: "By bus run" }),
      ).toHaveAttribute("aria-pressed", "false");
      expect(screen.queryByRole("region")).not.toBeInTheDocument();
    });

    it("puts the bus run view in the URL", async () => {
      // Given - the list view
      render(<ReferralsPage />);
      // When - By bus run is clicked
      await userEvent.click(screen.getByRole("button", { name: "By bus run" }));
      // Then - the URL is updated without a full navigation
      expect(replace).toHaveBeenCalledWith(
        { pathname: "/referrals", query: { view: "runs" } },
        undefined,
        { shallow: true },
      );
    });

    it("drops the view from the URL when going back to the list", async () => {
      // Given - the bus run view
      mockRouter({ view: "runs" });
      render(<ReferralsPage />);
      // When - List is clicked
      await userEvent.click(screen.getByRole("button", { name: "List" }));
      // Then - the view is removed from the URL
      expect(replace).toHaveBeenCalledWith(
        { pathname: "/referrals", query: {} },
        undefined,
        { shallow: true },
      );
    });
  });

  describe("bus run view", () => {
    beforeEach(() => {
      mockRouter({ view: "runs" });
      mockList({ data: SCHEDULED_REFERRALS });
    });

    it("groups referrals by day, then by run time, in the order they leave", () => {
      // Given - referrals on three runs over two days, and one with no run
      render(<ReferralsPage />);
      // Then - days, then runs within them, then the unscheduled group
      expect(
        screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
      ).toEqual([
        "Tue 8 Dec 2026",
        "Wed 9 Dec 2026",
        "Not scheduled · 1 referral",
      ]);
      expect(
        screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent),
      ).toEqual([
        "9:00 AM · 1 referral",
        "1:00 PM · 1 referral",
        "9:00 AM · 1 referral",
      ]);
    });

    it("shows a patient once for each referral, under its own run", () => {
      // Given - Alice has a referral on each of the three runs
      render(<ReferralsPage />);
      // Then - she appears under every run, with that run's referral
      const firstDay = screen.getByRole("region", { name: "Tue 8 Dec 2026" });
      const runs = within(firstDay).getAllByRole("region");

      expect(
        within(getBodyRows(runs[0])[0]).getByText("Referred for: Chronic"),
      ).toBeInTheDocument();
      expect(
        within(getBodyRows(runs[1])[0]).getByText("Referred for: Ears"),
      ).toBeInTheDocument();

      const secondDay = screen.getByRole("region", { name: "Wed 9 Dec 2026" });
      const [aliceOnDayTwo] = getBodyRows(secondDay);
      expect(within(aliceOnDayTwo).getByText("Alice Tan")).toBeInTheDocument();
      expect(
        within(aliceOnDayTwo).getByText("Referred for: Eyes"),
      ).toBeInTheDocument();
    });

    it("lists referrals with no run under not scheduled", () => {
      // Given - Bob has no run
      render(<ReferralsPage />);
      // Then - he is the only one under Not scheduled
      const unscheduled = screen.getByRole("region", {
        name: "Not scheduled · 1 referral",
      });
      const rows = getBodyRows(unscheduled);
      expect(rows).toHaveLength(1);
      expect(within(rows[0]).getByText("Bob Lim")).toBeInTheDocument();
    });

    it("leaves out completed referrals", () => {
      // Given - Bob's dental referral on the 9am run is completed
      render(<ReferralsPage />);
      // Then - only Alice is on the 9am run
      const firstDay = screen.getByRole("region", { name: "Tue 8 Dec 2026" });
      const [morningRun] = within(firstDay).getAllByRole("region");
      const rows = getBodyRows(morningRun);
      expect(rows).toHaveLength(1);
      expect(within(rows[0]).getByText("Alice Tan")).toBeInTheDocument();
      expect(
        screen.queryByText("Referred for: Dental"),
      ).not.toBeInTheDocument();
    });

    it("says so when every referral is completed", () => {
      // Given - the only referral is completed
      mockList({
        data: [{ ...ALICE, referralState: "Completed", ...MORNING_RUN }],
      });
      render(<ReferralsPage />);
      // Then - no groups show, only a message
      expect(
        screen.getByText("Every referral is completed. None need a bus run."),
      ).toBeInTheDocument();
      expect(screen.queryByRole("region")).not.toBeInTheDocument();
    });

    it("still shows completed referrals in the list view", () => {
      // Given - the list view, with Bob's completed referral
      mockRouter();
      render(<ReferralsPage />);
      // Then - the completed referral is listed
      expect(
        within(screen.getByRole("table")).getByText("Referred for: Dental"),
      ).toBeInTheDocument();
    });
  });

  it("shows a phone card per referral that links to it", () => {
    // Given - two referrals exist
    render(<ReferralsPage />);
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
    ).toHaveValue("Seen");
    expect(
      second.getByRole("link", { name: "View Referral PDF" }),
    ).toHaveAttribute("href", "/api/referrals/10/pdf");
  });

  it("counts referrals by status and filters the list by one", async () => {
    // Given - one New and one Seen referral
    const user = userEvent.setup();
    render(<ReferralsPage />);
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
});
