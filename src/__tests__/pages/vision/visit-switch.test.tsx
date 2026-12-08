import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import UpdateVisionPage from "@/pages/vision/update-vision/[patientId]";
import type { ReactNode } from "react";

const { state } = vi.hoisted(() => ({ state: { visitId: 1 } }));
vi.mock("next/router", () => ({
  useRouter: () => ({ query: { patientId: "1" } }),
}));
vi.mock("@/components/layouts/withDefaultLayout", () => ({
  default: (page: ReactNode) => page,
}));
vi.mock("@/components/layouts/PatientTopMenuLayout", () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/visits/VisitScopedPatientPage", () => ({
  VisitScopedPatientPage: ({
    children,
  }: {
    children: (patient: { id: number }, visit: { id: number }) => ReactNode;
  }) => children({ id: 1 }, { id: state.visitId }),
  VisitPlaceholder: () => null,
}));
vi.mock("@/utils/trpc", () => ({
  trpc: {
    useUtils: () => ({
      eyesightRouter: {
        getByVisitId: { setData: vi.fn(), invalidate: vi.fn() },
      },
    }),
    eyesightRouter: {
      getByVisitId: { useQuery: () => ({ data: null, isLoading: false }) },
      create: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      updateByVisitId: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
  },
}));

test("switching visits closes an unfinished after-glasses guide and clears its measurements", async () => {
  state.visitId = 1;
  const user = userEvent.setup();
  const { rerender } = render(<UpdateVisionPage />);
  await user.click(
    screen.getByRole("button", { name: "Guided test after glasses" }),
  );
  await user.click(
    screen.getByRole("button", { name: /Start with the right eye/ }),
  );
  await user.click(
    screen.getByRole("button", { name: "Cannot read the top line" }),
  );
  await user.click(
    screen.getByRole("button", { name: "Yes, check hand movement" }),
  );
  state.visitId = 2;
  rerender(<UpdateVisionPage />);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByLabelText("Right Eye After Glasses")).toHaveValue("");
});
