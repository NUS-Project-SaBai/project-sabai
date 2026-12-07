import { act, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { showBroadcastToast } from "@/components/BroadcastToast";
import type { BroadcastNotification } from "@/lib/validation/broadcasts";
import { findToast } from "@/__tests__/utils/helper-functions";

function broadcast(
  severity: BroadcastNotification["severity"],
  overrides: Partial<BroadcastNotification> = {},
): BroadcastNotification {
  return {
    id: 11,
    title: "Clinic closes early",
    body: "Pack up by 3pm.",
    severity,
    createdBy: null,
    createdAt: new Date("2026-11-20T00:00:00Z"),
    publishedAt: null,
    attempts: 0,
    senderName: "Dr Lim",
    ...overrides,
  };
}

function renderToaster() {
  render(<Toaster closeButton richColors />);
}

describe("showBroadcastToast", () => {
  beforeEach(() => {
    act(() => toast.dismiss());
  });

  it.each([
    ["info", "info"],
    ["warning", "warning"],
    ["critical", "error"],
  ] as const)("shows %s broadcasts as %s toasts", async (severity, type) => {
    renderToaster();
    act(() => showBroadcastToast(broadcast(severity)));

    const shown = await findToast();
    expect(shown).toHaveAttribute("data-type", type);
    expect(shown).toHaveTextContent("Clinic closes early");
  });

  it("shows the title, body and sender as plain text", async () => {
    renderToaster();
    act(() =>
      showBroadcastToast(broadcast("info", { title: "<b>Evacuate</b>" })),
    );

    const shown = await findToast();
    expect(shown).toHaveTextContent("<b>Evacuate</b>");
    expect(shown).toHaveTextContent("Pack up by 3pm.");
    expect(shown).toHaveTextContent("Dr Lim");
  });

  it("keeps critical broadcasts until they are dismissed", () => {
    const error = vi.spyOn(toast, "error");
    showBroadcastToast(broadcast("critical"));

    expect(error).toHaveBeenCalledWith(
      "Clinic closes early",
      expect.objectContaining({ id: "broadcast-11", duration: Infinity }),
    );
    error.mockRestore();
  });

  it("times out other broadcasts after 10 seconds", () => {
    const warning = vi.spyOn(toast, "warning");
    showBroadcastToast(broadcast("warning"));

    expect(warning).toHaveBeenCalledWith(
      "Clinic closes early",
      expect.objectContaining({ id: "broadcast-11", duration: 10_000 }),
    );
    warning.mockRestore();
  });

  it("can be dismissed with the close button", async () => {
    renderToaster();
    act(() => showBroadcastToast(broadcast("critical")));
    const shown = await findToast();

    await userEvent.click(
      shown.querySelector<HTMLButtonElement>("[data-close-button]")!,
    );
    await vi.waitFor(() =>
      expect(document.querySelector("[data-sonner-toast]")).toBeNull(),
    );
  });
});
