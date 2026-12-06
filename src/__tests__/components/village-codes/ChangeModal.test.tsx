import userEvent from "@testing-library/user-event";
import { render, screen, waitFor } from "@testing-library/react";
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
    toast.remove();
    window.localStorage.clear();

    mockTrpc.villageCodesRouter.update.useMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });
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

  it("sends one create for a double-clicked Save and cannot be closed while saving (regression)", async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();
    mockTrpc.villageCodesRouter.create.useMutation.mockReturnValue({
      mutate,
      isPending: false,
    });
    const onClose = vi.fn();
    render(<ChangeModal mode="new" onClose={onClose} />);
    await user.type(screen.getByPlaceholderText("e.g. V001"), "AA");
    await user.type(screen.getByPlaceholderText("Central Village"), "Alpha");

    await user.dblClick(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(mutate).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    await user.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("keeps the last keystroke of a new code's draft when closed at once (regression)", async () => {
    const user = userEvent.setup();
    mockTrpc.villageCodesRouter.create.useMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });
    const { unmount } = render(<ChangeModal mode="new" onClose={vi.fn()} />);
    await user.type(screen.getByPlaceholderText("e.g. V001"), "AB");
    unmount();

    render(<ChangeModal mode="new" onClose={vi.fn()} />);
    expect(screen.getByPlaceholderText("e.g. V001")).toHaveValue("AB");
  });

  it("rejects an edit that changes nothing, even after typing and undoing", async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();
    mockTrpc.villageCodesRouter.update.useMutation.mockReturnValue({
      mutate,
      isPending: false,
    });
    mockTrpc.villageCodesRouter.create.useMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });
    render(
      <>
        <ChangeModal
          mode="edit"
          onClose={vi.fn()}
          code={
            {
              id: 1,
              code: "PC",
              name: "PC Village",
              colorHex: "#ff5733",
              isVisible: true,
            } as never
          }
        />
      </>,
    );
    const name = screen.getByPlaceholderText("Central Village");
    await user.type(name, "x");
    await user.type(name, "{Backspace}");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByText("No form field changed!"),
    ).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });
});
