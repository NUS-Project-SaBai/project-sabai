import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Tooltip } from "@/components/interactive/Tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";

describe("Tooltip", () => {
  function renderTooltip({ disabled = false } = {}) {
    render(
      <TooltipProvider>
        <Tooltip id="tip" content="Not applicable">
          <input
            type="checkbox"
            aria-label="Option"
            aria-describedby="tip"
            disabled={disabled}
          />
        </Tooltip>
        <p>Elsewhere</p>
      </TooltipProvider>,
    );
  }

  const getControl = () => screen.getByRole("checkbox", { name: "Option" });
  const getTooltip = () => screen.getByRole("tooltip");
  const expectShown = () =>
    waitFor(() =>
      expect(getTooltip()).toHaveAttribute(
        "data-state",
        expect.stringMatching(/open/),
      ),
    );
  const expectCollapsed = () =>
    expect(getTooltip()).toHaveAttribute("data-state", "closed");

  it("keeps the tooltip in the accessibility tree while collapsed", () => {
    // Given - a control with a tooltip
    renderTooltip();
    // Then - the tooltip is present but visually hidden
    expectCollapsed();
    expect(getTooltip()).toHaveAttribute("id", "tip");
    expect(getControl()).toHaveAccessibleDescription("Not applicable");
  });

  describe("mouse", () => {
    it("shows on hover and hides when the pointer leaves", async () => {
      // Given - a control with a tooltip
      const user = userEvent.setup();
      renderTooltip();
      // When - the control is hovered
      await user.hover(getControl());
      // Then - the tooltip shows
      await expectShown();
      expect(getTooltip()).toHaveTextContent("Not applicable");
      // When - the pointer leaves
      await user.unhover(getControl());
      // Then - it hides again
      expectCollapsed();
    });

    it("shows on hover over a disabled control", async () => {
      // Given - a disabled control with a tooltip, as used for adult patients
      const user = userEvent.setup();
      renderTooltip({ disabled: true });
      // When - the control is hovered
      await user.hover(getControl());
      // Then - the tooltip shows
      await expectShown();
    });
  });

  describe("touch or pen", () => {
    it("opens on a tap and hides on a tap elsewhere", async () => {
      // Given - a disabled control with a tooltip, as used for adult patients
      renderTooltip({ disabled: true });
      // When - the control is tapped
      fireEvent.pointerDown(getControl(), { pointerType: "touch" });
      fireEvent.pointerUp(getControl(), { pointerType: "touch" });
      // Then - the tooltip opens without waiting for hover
      expect(getTooltip()).toHaveAttribute("data-state", "instant-open");
      // Radix starts listening for outside presses on the next tick, so the
      // opening press itself never dismisses the bubble.
      await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
      // When - the user taps somewhere else
      fireEvent.pointerDown(screen.getByText("Elsewhere"), {
        pointerType: "touch",
      });
      // Then - it hides
      expectCollapsed();
    });

    it("treats a pen tap the same as a finger tap", () => {
      // Given - a disabled control with a tooltip
      renderTooltip({ disabled: true });
      // When - the control is tapped with a pen
      fireEvent.pointerDown(getControl(), { pointerType: "pen" });
      // Then - the tooltip opens
      expect(getTooltip()).toHaveAttribute("data-state", "instant-open");
    });
  });

  describe("keyboard", () => {
    it("shows while focus is inside and hides on blur", async () => {
      // Given - a control with a tooltip
      const user = userEvent.setup();
      renderTooltip();
      // When - the control is tabbed to
      await user.tab();
      // Then - the tooltip shows
      await expectShown();
      // When - focus moves away
      await user.tab();
      // Then - it hides
      expectCollapsed();
    });
  });

  describe("assistive tech", () => {
    it("describes the control even while hidden", () => {
      // Given - a control pointing aria-describedby at the tooltip
      renderTooltip();
      // Then - the tooltip text is its accessible description
      expect(getControl()).toHaveAccessibleDescription("Not applicable");
    });
  });
});
