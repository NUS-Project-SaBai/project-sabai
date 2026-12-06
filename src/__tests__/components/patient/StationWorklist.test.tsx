import { render, screen, within } from "@testing-library/react";
import { StationWorklist } from "@/components/patient/StationWorklist";
import { paths } from "@/utils/paths";

const mockTrpc = vi.hoisted(() => ({
  patientsRouter: { listWithLatestVisit: { useQuery: vi.fn() } },
}));

vi.mock("@/utils/trpc", () => ({ trpc: mockTrpc }));

function patient(id: number, name: string, lastVisitDate: Date | null) {
  return {
    id,
    name,
    identificationNumber: null,
    contactNo: null,
    gender: "female",
    dateOfBirth: new Date("1990-01-01"),
    drugAllergy: "",
    hasPoorCard: false,
    hasBS2Card: false,
    hasSabaiCard: false,
    patientImagePublicId: null,
    patientImageUrl: null,
    rekognitionFaceId: null,
    villageCode: "PC",
    villageColorHex: "#ff0000",
    lastVisitDate,
  };
}

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);

describe("StationWorklist", () => {
  beforeEach(() => {
    mockTrpc.patientsRouter.listWithLatestVisit.useQuery.mockReturnValue({
      // The server sends the latest visit first.
      data: [
        patient(1, "Late arrival", minutesAgo(5)),
        patient(2, "Early arrival", minutesAgo(90)),
        patient(3, "Last month", new Date("2026-01-01T09:00:00")),
        patient(4, "Never visited", null),
      ],
      isLoading: false,
      isError: false,
    });
  });

  function rowNames(sectionName: string) {
    const section = screen.getByRole("region", { name: sectionName });
    return within(section)
      .getAllByRole("link")
      .filter((link) => link.closest("table"))
      .map((link) => link.textContent);
  }

  it("lists this session's arrivals earliest first, each row opening the station", () => {
    render(
      <StationWorklist
        station="Vitals"
        getRowHref={(row) => paths.vitalsDetail(row.id)}
      />,
    );
    const names = rowNames("Arrived this session");
    expect(names[0]).toMatch(/Early arrival/);
    expect(names[1]).toMatch(/Late arrival/);

    const section = screen.getByRole("region", {
      name: "Arrived this session",
    });
    const table = within(section).getByRole("table");
    expect(
      within(table).getByRole("link", { name: /Open vitals:\s*Early arrival/ }),
    ).toHaveAttribute("href", "/vitals/2");
  });

  it("keeps everyone else in a collapsed section", () => {
    render(
      <StationWorklist
        station="Vitals"
        getRowHref={(row) => paths.vitalsDetail(row.id)}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Other patients" }),
    ).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("2, latest visit first")).toBeInTheDocument();
  });

  it("explains an empty session", () => {
    mockTrpc.patientsRouter.listWithLatestVisit.useQuery.mockReturnValue({
      data: [patient(3, "Last month", new Date("2026-01-01T09:00:00"))],
      isLoading: false,
      isError: false,
    });
    render(<StationWorklist station="Dental" getRowHref={() => "/"} />);
    expect(
      screen.getByText(/No visits started in the last 12 hours/),
    ).toBeInTheDocument();
    // The other patients are what's left to work from, so they start open.
    expect(
      screen.getByRole("button", { name: "Other patients" }),
    ).toHaveAttribute("aria-expanded", "true");
  });
});
