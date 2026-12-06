import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterContext } from "next/dist/shared/lib/router-context.shared-runtime";
import type { NextRouter } from "next/router";
import PatientsBasePage from "@/pages/patient";

const mockTrpc = vi.hoisted(() => ({
  patientsRouter: {
    listWithLatestVisit: { useQuery: vi.fn() },
  },
}));

vi.mock("@/utils/trpc", () => ({ trpc: mockTrpc }));

const MOCK_PATIENTS = [
  {
    id: 12,
    name: "Alice Tan",
    patientImageUrl: null,
    gender: "female",
    dateOfBirth: new Date("1990-01-01"),
    contactNo: "91234567",
    hasPoorCard: true,
    hasBS2Card: false,
    hasSabaiCard: false,
    drugAllergy: "Penicillin, sulfa",
    villageCode: "PC",
    villageColorHex: "#ff0000",
    lastVisitDate: null,
  },
  {
    id: 34,
    name: "Bob Lim",
    patientImageUrl: null,
    gender: "male",
    dateOfBirth: new Date("1985-06-15"),
    contactNo: null,
    hasPoorCard: false,
    hasBS2Card: true,
    hasSabaiCard: false,
    drugAllergy: "None",
    villageCode: null,
    villageColorHex: null,
    lastVisitDate: null,
  },
];

function createMockRouter(): NextRouter {
  return {
    basePath: "",
    pathname: "/patient",
    route: "/patient",
    query: {},
    asPath: "/patient",
    isLocaleDomain: false,
    isReady: true,
    isPreview: false,
    isFallback: false,
    push: vi.fn().mockResolvedValue(true),
    replace: vi.fn().mockResolvedValue(true),
    reload: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn().mockResolvedValue(undefined),
    beforePopState: vi.fn(),
    events: { on: vi.fn(), off: vi.fn(), emit: vi.fn() },
  };
}

function renderWithRouter(router: NextRouter) {
  return render(
    <RouterContext.Provider value={router}>
      <PatientsBasePage />
    </RouterContext.Provider>,
  );
}

function getBodyRows() {
  const table = screen.getByRole("table");
  return within(table).getAllByRole("row").slice(1);
}

describe("PatientsBasePage", () => {
  beforeEach(() => {
    mockTrpc.patientsRouter.listWithLatestVisit.useQuery.mockReturnValue({
      data: MOCK_PATIENTS,
      isLoading: false,
      isError: false,
    });
  });

  it("makes each row one link to the patient record, with no View buttons", () => {
    // Given - two patients exist
    renderWithRouter(createMockRouter());
    // Then - each row's only link opens that patient's record
    const rows = getBodyRows();
    expect(rows).toHaveLength(2);
    const [first, second] = rows.map((row) => within(row).getAllByRole("link"));
    expect(first).toHaveLength(1);
    expect(first[0]).toHaveAttribute("href", "/patient/12");
    expect(first[0]).toHaveAccessibleName(
      /^Open record:\s*Alice Tan\s+2 drug allergies/,
    );
    expect(second[0]).toHaveAttribute("href", "/patient/34");
    expect(
      screen.queryByRole("link", { name: "View" }),
    ).not.toBeInTheDocument();
  });

  it("navigates to the clicked patient's record", async () => {
    // Given - two patients exist
    const router = createMockRouter();
    renderWithRouter(router);
    // When - the second patient's row link is clicked
    const rows = getBodyRows();
    await userEvent.click(within(rows[1]).getByRole("link"));
    // Then - the router navigates to that patient's record only
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith(
      "/patient/34",
      "/patient/34",
      expect.anything(),
    );
  });

  it("flags drug allergies and shows ID, age and sex in the row", () => {
    renderWithRouter(createMockRouter());
    const [alice, bob] = getBodyRows();
    // The compact flag names the first allergy and counts the rest.
    expect(
      within(alice).getAllByText("2 drug allergies: Penicillin, sulfa").length,
    ).toBeGreaterThan(0);
    expect(within(alice).getAllByText("+1").length).toBeGreaterThan(0);
    expect(within(alice).getByText("PC0012")).toBeInTheDocument();
    // "None" is not an allergy.
    expect(within(bob).queryByText(/Drug allerg/)).not.toBeInTheDocument();
    expect(within(bob).getByText("0034")).toBeInTheDocument();
  });
});
