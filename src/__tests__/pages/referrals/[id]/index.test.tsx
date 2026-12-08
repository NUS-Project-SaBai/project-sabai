import { render, screen, within } from "@testing-library/react";
import { useRouter } from "next/router";
import ReferralDetailsPage from "@/pages/referrals/[id]";

vi.mock("next/router", () => ({
  useRouter: vi.fn(),
}));

vi.mock("@/components/layouts/withDefaultLayout", () => ({
  default: (page: React.ReactNode) => page,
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
    getById: { useQuery: vi.fn() },
    getDentalPdfData: { useQuery: vi.fn() },
    updateState: { useMutation: vi.fn() },
    updateBooth: { useMutation: vi.fn() },
    updateParty: { useMutation: vi.fn() },
    updateMoney: { useMutation: vi.fn() },
    updateRun: { useMutation: vi.fn() },
  },
  referralPartnersRouter: {
    list: { useQuery: vi.fn(() => ({ data: [] })) },
  },
  usersRouter: {
    list: { useQuery: vi.fn(() => ({ data: [] })) },
  },
  referralRunsRouter: {
    list: { useQuery: vi.fn() },
  },
}));

vi.mock("@/utils/trpc", () => ({ trpc: mockTrpc }));

const DATE_OF_BIRTH = new Date("1990-05-17T00:00:00");

const MOCK_REFERRAL = {
  id: 11,
  referredFor: "Chronic",
  referralNotes: "Needs a cardiology review\nBring previous scans",
  referralState: "New",
  referralOutcome: null,
  consultId: 5,
  createdAt: new Date("2026-10-12T09:00:00"),
  consultDate: new Date("2026-10-12T08:30:00"),
  doctorId: "user-1",
  patientId: 12,
  patientName: "Alice Tan",
  patientGender: "female",
  patientDateOfBirth: DATE_OF_BIRTH,
  patientContactNo: "012 345 678",
  patientHasPoorCard: true,
  patientHasBS2Card: false,
  patientHasSabaiCard: true,
  patientImagePublicId: "p/alice",
  patientImageUrl: "https://img/p/alice",
  villageCodeId: 1,
  villageCode: "SB",
  villageColorHex: "#C0392B",
  referredToId: null,
  memberInChargeId: null,
  guardiansContacted: null,
  classOfService: null,
  descriptionOfService: null,
  patientSummaryFromScreening: null,
  remarksAtBooth: null,
  memberOnRunId: null,
  presentAtReferralParty: false,
  followUp: false,
  doctorsUpdated: false,
  amountPaidUsd: null,
  amountPaidRiels: null,
  memberWhoPaidId: null,
  referralRunId: null,
  runDate: null,
  runTime: null,
};

function mockReferral(referral: Record<string, unknown> | null) {
  mockTrpc.referralRouter.getById.useQuery.mockReturnValue({
    data: referral,
    isLoading: false,
    isError: false,
  });
}

function getOverview() {
  return within(screen.getByRole("region", { name: "Patient Details" }));
}

// Returns the <dd> paired with a <dt> label in the overview section.
function getOverviewValue(label: string) {
  return getOverview().getByText(label).nextElementSibling as HTMLElement;
}

describe("ReferralDetailsPage", () => {
  beforeEach(() => {
    vi.mocked(useRouter).mockReturnValue({
      isReady: true,
      query: { id: "11" },
    } as unknown as ReturnType<typeof useRouter>);
    mockTrpc.referralRouter.updateState.useMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });
    mockTrpc.referralRouter.updateBooth.useMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });
    mockTrpc.referralRouter.updateParty.useMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });
    mockTrpc.referralRouter.updateMoney.useMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });
    mockTrpc.referralRouter.updateRun.useMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });
    mockTrpc.referralRunsRouter.list.useQuery.mockReturnValue({ data: [] });
    mockReferral(MOCK_REFERRAL);
  });

  it("opens the patient details section by default", () => {
    // Given - a referral is opened
    render(<ReferralDetailsPage />);
    // Then - the first accordion section is expanded
    expect(
      screen.getByRole("button", { name: "Patient Details" }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("region", { name: "Patient Details" }),
    ).toBeVisible();
  });

  it("links to the referral PDF in a new tab", () => {
    // Given - a referral is opened
    render(<ReferralDetailsPage />);
    // Then - the header links to this referral's PDF
    const pdfLink = screen.getByRole("link", {
      name: "View Referral PDF",
    });
    expect(pdfLink).toHaveAttribute("href", "/api/referrals/11/pdf");
    expect(pdfLink).toHaveAttribute("target", "_blank");
  });

  it("shows the patient's photo, name, code, age and gender", () => {
    // Given - a referral is opened
    render(<ReferralDetailsPage />);
    // Then - the overview shows the patient's identity
    const overview = getOverview();
    expect(
      screen
        .getByRole("region", { name: "Patient Details" })
        .querySelector('img[src="https://img/p/alice"]'),
    ).toBeInTheDocument();
    expect(overview.getByText("Alice Tan (0012)")).toBeInTheDocument();
    expect(overview.getByText("SB0012")).toBeInTheDocument();
    expect(overview.getByText(/\d+ yrs • Female/)).toBeInTheDocument();
  });

  it("shows age, gender, date of birth, phone number, cards and referral details", () => {
    // Given - a referral for a patient with a POOR and a Sabai card
    render(<ReferralDetailsPage />);
    // Then - each field shows in the overview
    expect(getOverviewValue("Gender")).toHaveTextContent("Female");
    expect(getOverviewValue("Age")).toHaveTextContent(/years/);
    expect(getOverviewValue("Date of Birth")).toHaveTextContent(
      DATE_OF_BIRTH.toLocaleDateString(),
    );
    expect(getOverviewValue("Phone Number")).toHaveTextContent("012 345 678");

    const cards = within(getOverviewValue("Cards"))
      .getAllByRole("listitem")
      .map((card) => card.textContent);
    expect(cards).toEqual(["POOR", "Sabai Card"]);

    expect(getOverviewValue("Referral Type")).toHaveTextContent("Chronic");
    expect(getOverviewValue("Referral Notes")).toHaveTextContent(
      "Needs a cardiology review Bring previous scans",
    );
  });

  it("shows placeholders when the phone number, cards and notes are missing", () => {
    // Given - a patient with no phone number, no cards and no referral notes
    mockReferral({
      ...MOCK_REFERRAL,
      patientContactNo: null,
      patientHasPoorCard: false,
      patientHasSabaiCard: false,
      referralNotes: null,
    });
    render(<ReferralDetailsPage />);
    // Then - each missing field shows a placeholder
    expect(getOverviewValue("Phone Number")).toHaveTextContent("Not recorded");
    expect(getOverviewValue("Cards")).toHaveTextContent("No cards");
    expect(getOverviewValue("Referral Notes")).toHaveTextContent(
      "No notes entered",
    );
  });

  it("shows the referral booth section collapsed below patient details", () => {
    // Given - a referral is opened
    render(<ReferralDetailsPage />);
    // Then - the booth section is there but starts collapsed
    expect(
      screen.getByRole("button", { name: "Referral Booth" }),
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("shows the referral party section collapsed below the booth", () => {
    // Given - a referral is opened
    render(<ReferralDetailsPage />);
    // Then - the party section is there but starts collapsed
    expect(
      screen.getByRole("button", { name: "Referral Party" }),
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("shows the money section collapsed below the referral party", () => {
    // Given - a referral is opened
    render(<ReferralDetailsPage />);
    // Then - the money section is there but starts collapsed
    expect(screen.getByRole("button", { name: "Money" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("shows a not found message when the referral does not exist", () => {
    // Given - no referral matches the id
    mockReferral(null);
    render(<ReferralDetailsPage />);
    // Then - a not found message shows instead of the accordion
    expect(screen.getByText("Referral not found")).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Patient Details" }),
    ).not.toBeInTheDocument();
  });

  it("shows the bus run the referral is scheduled on", () => {
    // Given - a referral on the 9am run
    mockTrpc.referralRunsRouter.list.useQuery.mockReturnValue({
      data: [
        {
          id: 1,
          date: "2026-12-08",
          time: "09:00:00",
          isAcceptingNewReferrals: true,
          createdAt: new Date("2026-11-01"),
          updatedAt: new Date("2026-11-01"),
        },
      ],
    });
    mockReferral({ ...MOCK_REFERRAL, referralRunId: 1 });
    render(<ReferralDetailsPage />);
    // Then - the bus run dropdown shows that run
    expect(screen.getByRole("combobox", { name: "Bus run" })).toHaveValue("1");
  });
});

test("shows dental referral details and the dental PDF instead of using the medical referral ID", () => {
  vi.mocked(useRouter).mockReturnValue({
    isReady: true,
    query: { id: "11", source: "dental" },
  } as unknown as ReturnType<typeof useRouter>);
  mockTrpc.referralRouter.getDentalPdfData.useQuery.mockReturnValue({
    data: {
      patient: { id: 12, name: "Sample Patient" },
      visitDate: new Date("2026-12-08"),
      referral: {
        reason: "extraction",
        priority: "urgent",
        notes: "Review lower molar",
        facility: "Dental Clinic",
      },
    },
  });
  render(<ReferralDetailsPage />);
  expect(
    screen.getByRole("heading", { name: "Referral Details" }),
  ).toBeInTheDocument();
  for (const value of [
    "extraction",
    "urgent",
    "Review lower molar",
    "Dental Clinic",
  ]) {
    expect(screen.getByText(value)).toBeInTheDocument();
  }
  expect(
    screen.getByRole("link", { name: "View Referral PDF" }),
  ).toHaveAttribute("href", "/api/referrals/11/pdf?source=dental");
  expect(mockTrpc.referralRouter.getById.useQuery).not.toHaveBeenCalled();
});
