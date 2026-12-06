import { render, screen, within } from "@testing-library/react";
import { useRouter } from "next/router";
import ReferralDetailsPage from "@/pages/referrals/[id]";
import { TooltipProvider } from "@/components/ui/tooltip";

function renderPage() {
  return render(
    <TooltipProvider>
      <ReferralDetailsPage />
    </TooltipProvider>,
  );
}

vi.mock("next/router", () => ({
  useRouter: vi.fn(),
}));

vi.mock("@/components/layouts/withDefaultLayout", () => ({
  default: (page: React.ReactNode) => page,
}));

const mockTrpc = vi.hoisted(() => ({
  useUtils: vi.fn(() => ({
    referralRouter: {
      list: { invalidate: vi.fn() },
      getById: { invalidate: vi.fn() },
    },
  })),
  referralRouter: {
    getById: { useQuery: vi.fn() },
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
  patientsRouter: {
    getById: { useQuery: vi.fn() },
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

const MOCK_PATIENT = {
  id: 12,
  name: "Alice Tan",
  identificationNumber: null,
  contactNo: "012 345 678",
  gender: "Female",
  dateOfBirth: DATE_OF_BIRTH,
  hasPoorCard: true,
  hasBS2Card: false,
  hasSabaiCard: true,
  drugAllergy: "Penicillin",
  patientImagePublicId: "p/alice",
  patientImageUrl: "https://img/p/alice",
  rekognitionFaceId: null,
};

function mockPatient(patient: Record<string, unknown> | undefined) {
  mockTrpc.patientsRouter.getById.useQuery.mockReturnValue({
    data: patient,
    isLoading: patient === undefined,
  });
}

function mockReferral(referral: Record<string, unknown> | null) {
  mockTrpc.referralRouter.getById.useQuery.mockReturnValue({
    data: referral,
    isLoading: false,
    isError: false,
  });
}

function getSummary() {
  return within(
    screen.getByRole("complementary", { name: "Referral summary" }),
  );
}

// Returns the <dd> paired with a <dt> label in the referral summary.
function getSummaryValue(label: string) {
  return getSummary().getByText(label).nextElementSibling as HTMLElement;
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
    mockPatient(MOCK_PATIENT);
  });

  it("names the patient in the banner, with their drug allergies", () => {
    // Given - a referral for a patient allergic to penicillin
    renderPage();
    // Then - the banner shows who the referral is for and the allergy band
    const banner = within(screen.getByRole("region", { name: "Patient" }));
    expect(banner.getByText("Alice Tan")).toBeInTheDocument();
    expect(banner.getByText("SB0012")).toBeInTheDocument();
    expect(banner.getByText("POOR, Sabai")).toBeInTheDocument();
    expect(
      banner.getByRole("group", { name: "Drug allergy" }),
    ).toHaveTextContent("Penicillin");
    expect(banner.getByRole("link", { name: "Alice Tan" })).toHaveAttribute(
      "href",
      "/patient/12",
    );
    expect(mockTrpc.patientsRouter.getById.useQuery).toHaveBeenCalledWith(
      { id: 12 },
      { enabled: true },
    );
  });

  it("shows the photo, name and code from the referral while the patient loads", () => {
    // Given - the patient record has not loaded yet
    mockPatient(undefined);
    renderPage();
    // Then - a placeholder banner shows what the referral already knows
    const region = screen.getByRole("region", { name: "Patient" });
    expect(within(region).getByText("Alice Tan")).toBeInTheDocument();
    expect(within(region).getByText("SB0012")).toBeInTheDocument();
    expect(
      region.querySelector('img[src="https://img/p/alice"]'),
    ).toBeInTheDocument();
  });

  it("links to the referral PDF in a new tab", () => {
    // Given - a referral is opened
    renderPage();
    // Then - the summary links to this referral's PDF
    const pdfLink = getSummary().getByRole("link", { name: "Referral PDF" });
    expect(pdfLink).toHaveAttribute("href", "/api/referrals/11/pdf");
    expect(pdfLink).toHaveAttribute("target", "_blank");
  });

  it("summarises the status, reason, date and phone number", () => {
    // Given - a new referral with notes and a phone number
    renderPage();
    // Then - each shows in the summary rail
    expect(
      getSummary().getByRole("combobox", { name: "Referral status" }),
    ).toHaveValue("New");
    expect(getSummaryValue("Referred for")).toHaveTextContent(
      "ChronicNeeds a cardiology review Bring previous scans",
    );
    expect(getSummaryValue("Referred")).toHaveTextContent("12 October 2026");
    expect(
      getSummary().getByRole("link", { name: "Consults" }),
    ).toHaveAttribute("href", "/consults/12");
    expect(
      getSummary().getByRole("link", { name: "012 345 678" }),
    ).toHaveAttribute("href", "tel:012345678");
  });

  it("shows placeholders when the phone number and notes are missing", () => {
    // Given - a referral with no notes for a patient with no phone number
    mockReferral({
      ...MOCK_REFERRAL,
      patientContactNo: null,
      referralNotes: null,
    });
    renderPage();
    // Then - each missing field says so
    expect(getSummaryValue("Patient phone")).toHaveTextContent(
      "Not recorded. Add it on the patient record.",
    );
    expect(getSummaryValue("Referred for")).toHaveTextContent("No notes");
  });

  it("shows the booth and party forms open, each with its own save", () => {
    // Given - a referral is opened
    renderPage();
    // Then - both workflow sections are on screen, not behind a click
    expect(
      screen.getByRole("region", { name: "Referral booth" }),
    ).toBeVisible();
    expect(
      screen.getByRole("region", { name: "Referral party" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Save booth details" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Save party details" }),
    ).toBeInTheDocument();
  });

  it("shows the money section collapsed below the referral party", () => {
    // Given - a referral is opened
    renderPage();
    // Then - the money section is there but starts collapsed
    expect(screen.getByRole("button", { name: "Money" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("shows a not found message when the referral does not exist", () => {
    // Given - no referral matches the id
    mockReferral(null);
    renderPage();
    // Then - a not found message shows instead of the referral
    expect(screen.getByText("Referral not found")).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Referral booth" }),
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
