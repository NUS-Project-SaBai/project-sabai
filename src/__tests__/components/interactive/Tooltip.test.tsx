import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Tooltip, TOUCH_DISPLAY_MS } from "@/components/interactive/Tooltip";

describe("Tooltip", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  function renderTooltip({ disabled = false } = {}) {
    render(
      <>
        <Tooltip id="tip" content="Not applicable">
          <input
            type="checkbox"
            aria-label="Option"
            aria-describedby="tip"
            disabled={disabled}
          />
        </Tooltip>
        <p>Elsewhere</p>
      </>,
    );
  }

  const getControl = () => screen.getByRole("checkbox", { name: "Option" });

  it("is hidden until interacted with", () => {
    // Given - a control with a tooltip
    renderTooltip();
    // Then - the tooltip is not shown
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  describe("mouse", () => {
    it("shows on hover and hides when the pointer leaves", async () => {
      // Given - a control with a tooltip
      const user = userEvent.setup();
      renderTooltip();
      // When - the control is hovered
      await user.hover(getControl());
      // Then - the tooltip shows
      expect(screen.getByRole("tooltip")).toHaveTextContent("Not applicable");
      // When - the pointer leaves
      await user.unhover(getControl());
      // Then - it hides again
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    });

    it("shows on hover over a disabled control", async () => {
      // Given - a disabled control with a tooltip, as used for adult patients
      const user = userEvent.setup();
      renderTooltip({ disabled: true });
      // When - the control is hovered
      await user.hover(getControl());
      // Then - the tooltip shows
      expect(screen.getByRole("tooltip")).toBeInTheDocument();
    });

    it("stays up while hovered, even after a click", () => {
      // Given - a control with a tooltip, and a clock we control. Events are
      // fired directly: user-event hangs under Vitest fake timers.
      vi.useFakeTimers();
      renderTooltip();
      // When - the control is clicked and the pointer stays over it
      const pointer = { pointerType: "mouse" };
      fireEvent.pointerEnter(getControl(), pointer);
      fireEvent.pointerDown(getControl(), pointer);
      fireEvent.pointerUp(getControl(), pointer);
      expect(screen.getByRole("tooltip")).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(TOUCH_DISPLAY_MS));
      // Then - the tooltip is still up; the tap display time does not apply
      expect(screen.getByRole("tooltip")).toBeInTheDocument();
    });
  });

  describe("touch or pen", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    /**
     * A finger (or pen) tap. Fired directly rather than through user-event,
     * which waits on a setTimeout after each action and so hangs under Vitest
     * fake timers.
     */
    function tap(target: Element, pointerType: "touch" | "pen" = "touch") {
      fireEvent.pointerDown(target, { pointerType });
      fireEvent.pointerUp(target, { pointerType });
    }

    it("stays up after a tap until the display time runs out", () => {
      // Given - a disabled control with a tooltip, as used for adult patients
      renderTooltip({ disabled: true });
      // When - the control is tapped
      tap(getControl());
      // Then - the tooltip shows and is still up just before the timeout
      expect(screen.getByRole("tooltip")).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(TOUCH_DISPLAY_MS - 1));
      expect(screen.getByRole("tooltip")).toBeInTheDocument();
      // When - the display time runs out
      act(() => vi.advanceTimersByTime(1));
      // Then - it hides
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    });

    it("treats a pen tap the same as a finger tap", () => {
      // Given - a disabled control with a tooltip
      renderTooltip({ disabled: true });
      // When - the control is tapped with a pen
      tap(getControl(), "pen");
      // Then - the tooltip shows, then hides when the display time runs out
      expect(screen.getByRole("tooltip")).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(TOUCH_DISPLAY_MS));
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    });

    it("restarts the display time when tapped again", () => {
      // Given - a tooltip opened by a tap, partway through its display time
      renderTooltip({ disabled: true });
      tap(getControl());
      act(() => vi.advanceTimersByTime(TOUCH_DISPLAY_MS - 1000));
      // When - it is tapped again
      tap(getControl());
      act(() => vi.advanceTimersByTime(TOUCH_DISPLAY_MS - 1));
      // Then - it is still up, timed from the second tap
      expect(screen.getByRole("tooltip")).toBeInTheDocument();
    });

    it("still hides on time when the tap also focuses the control", () => {
      // Given - an enabled control, which takes focus when tapped
      renderTooltip();
      // When - the control is tapped and gains focus
      tap(getControl());
      act(() => getControl().focus());
      // Then - focus does not cancel the tap's display time
      act(() => vi.advanceTimersByTime(TOUCH_DISPLAY_MS));
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    });

    it("hides when the user taps elsewhere", () => {
      // Given - a tooltip opened by a tap
      renderTooltip({ disabled: true });
      tap(getControl());
      // When - the user taps somewhere else
      tap(screen.getByText("Elsewhere"));
      // Then - it hides straight away
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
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
      expect(screen.getByRole("tooltip")).toBeInTheDocument();
      // When - focus moves away
      await user.tab();
      // Then - it hides
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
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
