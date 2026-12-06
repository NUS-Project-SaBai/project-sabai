import { useState } from "react";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterContext } from "next/dist/shared/lib/router-context.shared-runtime";
import type { NextRouter } from "next/router";
import ReferralsPage from "@/pages/referrals";
import {
  assertBreadcrumbs,
  assertLoadingSpinner,
  pickOption,
} from "@/__tests__/utils/helper-functions";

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
  },
}));

vi.mock("@/utils/trpc", () => ({ trpc: mockTrpc }));

const MOCK_REFERRALS = [
  {
    id: 11,
    referredFor: "Chronic",
    referralNotes: "Follow up",
    referralState: "New",
    referralOutcome: null,
    consultId: 5,
    createdAt: new Date("2026-10-12T09:00:00"),
    consultDate: new Date("2026-10-12T08:30:00"),
    doctorId: "user-1",
    patientId: 12,
    patientName: "Alice Tan",
    patientImagePublicId: "p/alice",
    patientImageUrl: "https://img/p/alice",
    villageCodeId: 1,
    villageCode: "SB",
    villageColorHex: "#C0392B",
  },
  {
    id: 10,
    referredFor: "Acute",
    referralNotes: null,
    referralState: "Seen",
    referralOutcome: null,
    consultId: 4,
    createdAt: new Date("2026-10-11T09:00:00"),
    consultDate: new Date("2026-10-11T08:30:00"),
    doctorId: "user-1",
    patientId: 34,
    patientName: "Bob Lim",
    patientImagePublicId: "p/bob",
    patientImageUrl: "https://img/p/bob",
    villageCodeId: 2,
    villageCode: "PC",
    villageColorHex: "#2E86C1",
  },
];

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
    replace: async (url: { query: Record<string, string> }) => {
      setQuery(url.query);
      return true;
    },
  } as unknown as NextRouter;
  return (
    <RouterContext.Provider value={router}>
      <ReferralsPage />
    </RouterContext.Provider>
  );
}

function getBodyRows() {
  const table = screen.getByRole("table");
  return within(table).getAllByRole("row").slice(1);
}

describe("ReferralsPage", () => {
  beforeEach(() => {
    mockTrpc.referralRouter.updateState.useMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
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
