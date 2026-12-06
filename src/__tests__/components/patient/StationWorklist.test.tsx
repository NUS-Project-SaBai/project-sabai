import { act, render, screen, within } from "@testing-library/react";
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

  describe("while the list is open", () => {
    afterEach(() => vi.useRealTimers());

    function mockList(rows: ReturnType<typeof patient>[]) {
      mockTrpc.patientsRouter.listWithLatestVisit.useQuery.mockReturnValue({
        data: rows,
        isLoading: false,
        isError: false,
      });
    }

    it("puts a patient who arrives after the list opened in the queue", () => {
      vi.useFakeTimers({ now: new Date("2026-12-06T09:00:00Z") });
      mockList([patient(3, "Last month", new Date("2026-11-01T09:00:00Z"))]);
      const { rerender } = render(
        <StationWorklist station="Vitals" getRowHref={() => "/"} />,
      );

      act(() => vi.advanceTimersByTime(5 * 60_000));
      // A visit started 4 minutes after the list opened.
      mockList([
        patient(5, "New arrival", new Date("2026-12-06T09:04:00Z")),
        patient(3, "Last month", new Date("2026-11-01T09:00:00Z")),
      ]);
      rerender(<StationWorklist station="Vitals" getRowHref={() => "/"} />);

      expect(rowNames("Arrived this session")).toEqual([
        expect.stringMatching(/New arrival/),
      ]);
    });

    it("counts a visit a few minutes ahead of this device's clock as arrived", () => {
      mockList([patient(5, "Server ahead", minutesAgo(-3))]);
      render(<StationWorklist station="Vitals" getRowHref={() => "/"} />);
      expect(rowNames("Arrived this session")).toEqual([
        expect.stringMatching(/Server ahead/),
      ]);
    });

    it("updates the other patients in place when the first patient arrives", () => {
      mockList([patient(3, "Last month", new Date("2026-01-01T09:00:00"))]);
      const { rerender } = render(
        <StationWorklist station="Vitals" getRowHref={() => "/"} />,
      );
      const section = screen.getByRole("region", { name: "Other patients" });
      const toggle = () =>
        screen.getByRole("button", { name: "Other patients" });
      expect(toggle()).toHaveAttribute("aria-expanded", "true");

      mockList([
        patient(5, "New arrival", minutesAgo(1)),
        patient(3, "Last month", new Date("2026-01-01T09:00:00")),
      ]);
      rerender(<StationWorklist station="Vitals" getRowHref={() => "/"} />);

      // The queue is the list to work from now, so the others collapse, but
      // the panel is the same one (not remounted), so its table keeps its sort.
      expect(toggle()).toHaveAttribute("aria-expanded", "false");
      expect(screen.getByRole("region", { name: "Other patients" })).toBe(
        section,
      );
    });
  });

  it("does not describe a failed load as an empty session", () => {
    mockTrpc.patientsRouter.listWithLatestVisit.useQuery.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: vi.fn(),
    });
    render(<StationWorklist station="Vitals" getRowHref={() => "/"} />);
    expect(screen.queryByText(/in the last 12 h/)).not.toBeInTheDocument();
    expect(screen.queryByText(/No visits started/)).not.toBeInTheDocument();
    expect(
      screen.getByText(
        "Patients could not be loaded. Check the connection and try again.",
      ),
    ).toBeInTheDocument();
  });
});
