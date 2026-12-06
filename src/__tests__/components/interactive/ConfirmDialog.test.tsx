import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConfirmDialog } from "@/components/interactive/ConfirmDialog";

function renderDialog({
  title = "Confirm Deletion?",
  rows = [["Name:", "Panadol"]] as [string, string][],
  onConfirm = vi.fn(),
  onCancel = vi.fn(),
  isPending = false,
  pendingTitle = "Deleting...",
}: {
  title?: string;
  rows?: [string, React.ReactNode][];
  onConfirm?: () => void;
  onCancel?: () => void;
  isPending?: boolean;
  pendingTitle?: string;
} = {}) {
  render(
    <ConfirmDialog
      title={title}
      rows={rows}
      onConfirm={onConfirm}
      onCancel={onCancel}
      isPending={isPending}
      pendingTitle={pendingTitle}
    />,
  );
  return { onConfirm, onCancel };
}

describe("ConfirmDialog", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders the title and every label/value row", () => {
    renderDialog({
      rows: [
        ["Brand:", "Panadol"],
        ["Active Ingredient:", "Paracetamol"],
        ["Unit:", "mg"],
      ],
    });

    expect(
      screen.getByRole("heading", {
        name: "Confirm Deletion?",
        hidden: true,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Brand:")).toBeInTheDocument();
    expect(screen.getByText("Panadol")).toBeInTheDocument();
    expect(screen.getByText("Active Ingredient:")).toBeInTheDocument();
    expect(screen.getByText("Paracetamol")).toBeInTheDocument();
    expect(screen.getByText("Unit:")).toBeInTheDocument();
    expect(screen.getByText("mg")).toBeInTheDocument();
  });

  it("renders a row without a value when the value is null", () => {
    renderDialog({ rows: [["Remarks:", null]] });

    expect(screen.getByText("Remarks:")).toBeInTheDocument();
  });

  it("does not invoke either callback on mount", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    renderDialog({ onConfirm, onCancel });

    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("calls onCancel when Cancel is clicked", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    renderDialog({ onConfirm, onCancel });

    await user.click(
      screen.getByRole("button", { name: "Cancel", hidden: true }),
    );

    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("calls onConfirm when Confirm is clicked", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    renderDialog({ onConfirm, onCancel });

    await user.click(
      screen.getByRole("button", { name: "Confirm", hidden: true }),
    );

    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("disables Confirm and swaps its label while pending", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();

    renderDialog({ onConfirm, isPending: true, pendingTitle: "Deleting..." });

    const confirm = screen.getByRole("button", {
      name: "Deleting...",
      hidden: true,
    });
    expect(confirm).toBeDisabled();

    await user.click(confirm);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
