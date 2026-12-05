import userEvent from "@testing-library/user-event";
import { cleanup, render, screen } from "@testing-library/react";
import { toast } from "react-hot-toast";
import ChangeModal from "@/components/village-codes/ChangeModal";
import { trpc } from "@/utils/trpc";

vi.mock("@/utils/trpc", () => ({
  trpc: {
    useUtils: vi.fn(() => ({
      villageCodesRouter: { list: { invalidate: vi.fn() } },
    })),
    villageCodesRouter: {
      create: { useMutation: vi.fn() },
      update: { useMutation: vi.fn() },
    },
  },
}));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockTrpc = trpc as any;

describe("ChangeModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    toast.remove();
    window.localStorage.clear();

    mockTrpc.villageCodesRouter.update.useMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("shows the server's conflict message when a village code is already taken", async () => {
    const user = userEvent.setup();

    mockTrpc.villageCodesRouter.create.useMutation.mockImplementation(
      ({ onError }: { onError: (error: unknown) => void }) => ({
        mutate: vi.fn(() =>
          onError({
            message: "Another village already has this code.",
            data: { code: "CONFLICT" },
          }),
        ),
        isPending: false,
      }),
    );

    render(<ChangeModal mode="new" onClose={vi.fn()} />);

    await user.type(screen.getByPlaceholderText("e.g. V001"), "AA");
    await user.type(screen.getByPlaceholderText("Central Village"), "Alpha");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByText("Another village already has this code."),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Unable to create village code."),
    ).not.toBeInTheDocument();
  });
});
