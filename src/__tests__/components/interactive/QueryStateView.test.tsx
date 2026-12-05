import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import QueryStateView from "@/components/interactive/QueryStateView";

function renderView(
  overrides: Partial<Parameters<typeof QueryStateView>[0]> = {},
) {
  return render(
    <QueryStateView
      isLoading={false}
      isError={false}
      isEmpty={false}
      emptyMessage="Nothing here yet"
      {...overrides}
    >
      <p>Query content</p>
    </QueryStateView>,
  );
}

describe("QueryStateView", () => {
  it("shows the error state first", () => {
    renderView({ isError: true, isLoading: true, isEmpty: true });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "An error has occurred!",
    );
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    expect(screen.queryByTestId("loading-spinner")).not.toBeInTheDocument();
    expect(screen.queryByText("Nothing here yet")).not.toBeInTheDocument();
  });

  it("offers a retry action when onRetry is provided", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    renderView({ isError: true, onRetry });

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("does not render a retry action without onRetry", () => {
    renderView({ isError: true });

    expect(
      screen.queryByRole("button", { name: "Try again" }),
    ).not.toBeInTheDocument();
  });

  it("shows the loading spinner with the default message", () => {
    renderView({ isLoading: true, isEmpty: true });

    expect(screen.getByTestId("loading-spinner")).toBeInTheDocument();
    expect(screen.getByText("Loading patients…")).toBeInTheDocument();
  });

  it("passes a custom loading message through to the spinner", () => {
    renderView({ isLoading: true, loadingMessage: "Loading referrals..." });

    expect(screen.getByText("Loading referrals...")).toBeInTheDocument();
  });

  it("shows the empty message", () => {
    renderView({ isEmpty: true });

    expect(screen.getByText("Nothing here yet")).toBeInTheDocument();
    expect(screen.queryByTestId("loading-spinner")).not.toBeInTheDocument();
  });

  it("renders its children once data is available", () => {
    renderView();

    expect(screen.getByText("Query content")).toBeInTheDocument();
    expect(screen.queryByTestId("loading-spinner")).not.toBeInTheDocument();
    expect(
      screen.queryByText("An error has occurred!"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Nothing here yet")).not.toBeInTheDocument();
  });
});
