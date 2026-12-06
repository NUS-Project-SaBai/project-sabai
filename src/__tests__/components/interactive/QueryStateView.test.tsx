import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import QueryStateView, {
  type FlagProps,
} from "@/components/interactive/QueryStateView";

function renderView(overrides: Partial<Omit<FlagProps, "children">> = {}) {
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

describe("QueryStateView with a query", () => {
  const renderView = (
    query: { data: string[] | undefined; isError: boolean; error?: unknown },
    onRetry?: () => void,
  ) =>
    render(
      <QueryStateView
        query={query}
        emptyMessage="Nothing here"
        loadingMessage="Loading rows…"
        errorMessage="Rows could not be loaded."
        onRetry={onRetry}
      >
        {(rows) => (
          <ul>
            {rows.map((row) => (
              <li key={row}>{row}</li>
            ))}
          </ul>
        )}
      </QueryStateView>,
    );

  it("shows loading until there is data", () => {
    renderView({ data: undefined, isError: false });
    expect(screen.getByText("Loading rows…")).toBeInTheDocument();
  });

  it("names what failed when nothing could be loaded", () => {
    const onRetry = vi.fn();
    renderView({ data: undefined, isError: true }, onRetry);
    expect(screen.getByText("Rows could not be loaded.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("keeps the loaded data when a refresh fails", () => {
    renderView({ data: ["a", "b"], isError: true });
    expect(screen.getByText("a")).toBeInTheDocument();
    expect(screen.getByText(/Couldn't refresh/)).toBeInTheDocument();
    expect(
      screen.queryByText("Rows could not be loaded."),
    ).not.toBeInTheDocument();
  });

  it("shows the empty message for an empty list", () => {
    renderView({ data: [], isError: false });
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
  });
});
