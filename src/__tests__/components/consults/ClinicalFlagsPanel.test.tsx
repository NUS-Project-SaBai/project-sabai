import { render, screen } from "@testing-library/react";
import { ClinicalFlagsPanel } from "@/components/consults/ClinicalFlagsPanel";
import { trpc } from "@/utils/trpc";

vi.mock("@/utils/trpc", () => ({
  trpc: {
    vitalsRouter: { getByVisitId: { useQuery: vi.fn() } },
    childVitalsRouter: { getByVisitId: { useQuery: vi.fn() } },
    pubertyRouter: { getByVisitId: { useQuery: vi.fn() } },
  },
}));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockTrpc = trpc as any;

const PATIENT = {
  dateOfBirth: new Date("2015-01-01"),
  gender: "female" as const,
};

describe("ClinicalFlagsPanel", () => {
  beforeEach(() => {
    mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: {
        systolic: 88,
        diastolic: 54,
        temperature: "38.2",
        height: "95",
        weight: "12",
      },
    });
    mockTrpc.childVitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: { scoliosis: "abnormal", pallor: true },
    });
    mockTrpc.pubertyRouter.getByVisitId.useQuery.mockReturnValue({
      data: { menarche: false, thelarche: true },
    });
  });

  it("renders vital flags above registration screening answers", () => {
    render(
      <ClinicalFlagsPanel
        visitId={1}
        visitDate={new Date("2020-01-01")}
        patient={PATIENT}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Clinical Flags" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Hypotension")).toBeInTheDocument();
    expect(screen.getByText("Fever")).toBeInTheDocument();
    expect(screen.getByText("Low Height")).toBeInTheDocument();
    expect(screen.getByText("Low Weight")).toBeInTheDocument();

    expect(screen.getByText("Registration Screening")).toBeInTheDocument();
    expect(screen.getByText("Scoliosis")).toBeInTheDocument();
    expect(screen.getByText("Pallor")).toBeInTheDocument();
    expect(screen.getByText("Menarche")).toBeInTheDocument();
    expect(
      screen.getByText("Thelarche (Breast Development)"),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Yes").length).toBeGreaterThan(0);
    expect(screen.getAllByText("No").length).toBeGreaterThan(0);
  });

  it("renders nothing when there are no flags or screening answers", () => {
    mockTrpc.vitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: { systolic: 110, diastolic: 70, temperature: "36.8" },
    });
    mockTrpc.childVitalsRouter.getByVisitId.useQuery.mockReturnValue({
      data: null,
    });
    mockTrpc.pubertyRouter.getByVisitId.useQuery.mockReturnValue({
      data: null,
    });

    const { container } = render(
      <ClinicalFlagsPanel
        visitId={1}
        visitDate={new Date("2020-01-01")}
        patient={PATIENT}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
