import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppPanel } from "@/components/app/AppPanel";

describe("AppPanel", () => {
  beforeEach(() => localStorage.clear());

  it("names the section by its title and shows the body", () => {
    render(
      <AppPanel title="Visit history" description="3 visits">
        <p>Body</p>
      </AppPanel>,
    );
    expect(
      screen.getByRole("region", { name: "Visit history" }),
    ).toBeInTheDocument();
    expect(screen.getByText("3 visits")).toBeInTheDocument();
    expect(screen.getByText("Body")).toBeVisible();
  });

  it("starts a collapsible panel closed, keeping the summary and the body mounted", async () => {
    const user = userEvent.setup();
    render(
      <AppPanel title="Notes" description="Empty" collapsible>
        <input aria-label="Note" />
      </AppPanel>,
    );
    const toggle = screen.getByRole("button", { name: "Notes" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("Empty")).toBeInTheDocument();
    expect(screen.getByLabelText("Note")).not.toBeVisible();

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByLabelText("Note")).toBeVisible();
  });

  it("hides header actions while collapsed", () => {
    render(
      <AppPanel title="Notes" collapsible actions={<button>Add</button>}>
        body
      </AppPanel>,
    );
    expect(
      screen.queryByRole("button", { name: "Add" }),
    ).not.toBeInTheDocument();
  });

  it("remembers the open state under its collapse key", async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <AppPanel title="History" collapsible collapseKey="history">
        body
      </AppPanel>,
    );
    await user.click(screen.getByRole("button", { name: "History" }));
    unmount();

    render(
      <AppPanel title="History" collapsible collapseKey="history">
        body
      </AppPanel>,
    );
    expect(screen.getByRole("button", { name: "History" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("follows a later defaultOpen until the user toggles it", async () => {
    const user = userEvent.setup();
    const panel = (defaultOpen: boolean) => (
      <AppPanel title="Notes" collapsible defaultOpen={defaultOpen}>
        body
      </AppPanel>
    );
    const { rerender } = render(panel(false));
    const toggle = screen.getByRole("button", { name: "Notes" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    // The saved note loaded after the first render.
    rerender(panel(true));
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    // The user's choice wins from then on.
    await user.click(toggle);
    rerender(panel(true));
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });
});
