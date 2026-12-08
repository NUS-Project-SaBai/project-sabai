import { render, screen } from "@testing-library/react";
import { PreviousConsults } from "@/components/consults/PreviousConsults";
import type { ConsultWithDiagnoses } from "@/types/consults";

const { consultsQuery } = vi.hoisted(() => ({ consultsQuery: vi.fn() }));

vi.mock("@/utils/trpc", () => ({
  trpc: {
    consultsRouter: {
      getByVisitId: { useQuery: consultsQuery },
    },
  },
}));

vi.mock("react-hot-toast", () => ({
  default: { error: vi.fn(), success: vi.fn() },
}));

function consult(
  overrides: Partial<ConsultWithDiagnoses> = {},
): ConsultWithDiagnoses {
  return {
    id: 1,
    visitId: 10,
    doctorId: "doctor-1",
    date: new Date("2026-03-01T10:00:00Z"),
    pastMedicalHistory: null,
    consultation: "Sore throat",
    treatmentPlan: null,
    remarks: null,
    isAuthor: true,
    diagnoses: [{ id: 1, consultId: 1, category: "Others", details: "URI" }],
    orders: [],
    referrals: [],
    ...overrides,
  } as ConsultWithDiagnoses;
}

beforeEach(() => {
  consultsQuery.mockReturnValue({ data: [], isLoading: false });
});

it("renders orders and referrals on previous consult cards", () => {
  consultsQuery.mockReturnValue({
    data: [
      consult({
        orders: [
          {
            id: 7,
            consultId: 1,
            quantity: 10,
            dosageInstructions: "1 tab daily",
            status: "PENDING",
            activeIngredientName: "Paracetamol 500mg",
            unitOfMeasurement: "tablets",
          },
        ],
        referrals: [
          {
            id: 3,
            consultId: 1,
            referredFor: "Diagnostic",
            referralSummary: "Chest X-ray",
            referralNotes: "Follow up next week",
            referralState: "New",
          },
        ],
      }),
    ],
    isLoading: false,
  });

  render(
    <PreviousConsults visitId={10} editingId={null} onEdit={() => undefined} />,
  );

  expect(screen.getByText("Orders")).toBeInTheDocument();
  expect(screen.getByText(/Paracetamol 500mg/)).toBeInTheDocument();
  expect(screen.getByText(/Qty: 10 tablets/)).toBeInTheDocument();
  expect(screen.getByText("1 tab daily")).toBeInTheDocument();

  expect(screen.getByText("Referral")).toBeInTheDocument();
  expect(screen.getByText(/Diagnostic/)).toBeInTheDocument();
  expect(screen.getByText("Chest X-ray")).toBeInTheDocument();
  expect(screen.getByText("Follow up next week")).toBeInTheDocument();
});

it("omits empty orders and referral sections", () => {
  consultsQuery.mockReturnValue({
    data: [consult()],
    isLoading: false,
  });

  render(
    <PreviousConsults visitId={10} editingId={null} onEdit={() => undefined} />,
  );

  expect(screen.queryByText("Orders")).not.toBeInTheDocument();
  expect(screen.queryByText("Referral")).not.toBeInTheDocument();
  expect(screen.getByText("Sore throat")).toBeInTheDocument();
});
