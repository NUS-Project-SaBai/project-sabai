import { screen, waitFor, within } from "@testing-library/react";

/**
 * Asserts that the LoadingSpinner component is being used.
 * @param text Message displayed on the LoadingSpinner
 */
export function assertLoadingSpinner(text: string) {
  expect(screen.getByTestId("loading-spinner")).toBeInTheDocument();
  expect(screen.getByText(text)).toBeInTheDocument();
}

/**
 * Asserts that the breadcrumbs are rendered with the correct length and matches the text content of the params in the same order.
 * @param crumbs An array of strings matching the textcontent of each element in the BreadCrumb.
 */
export function assertBreadcrumbs(crumbs: string[]) {
  const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
  expect(nav).toBeInTheDocument();

  // shadcn breadcrumbs render as an ordered list; separators are presentation
  // only, so the list items map one-to-one to the supplied crumbs.
  const items = within(nav).getAllByRole("listitem");
  expect(items).toHaveLength(crumbs.length);
  crumbs.forEach((crumb, index) => {
    expect(items[index]).toHaveTextContent(crumb);
  });

  const links = within(nav)
    .getAllByRole("link")
    .filter((link) => link.getAttribute("aria-disabled") !== "true");
  expect(links).toHaveLength(crumbs.length - 1);

  for (let i = 0; i < crumbs.length - 1; i++) {
    expect(links[i]).toHaveTextContent(crumbs[i]);
  }
}

/**
 * Verifies that the visual layout, row and col length, and text contents of a table matches an array representation.
 * @param table The HTML element of the table element.
 * @param rowContents A 2D array representing rows and columns of a table.
 */
export function assertTableContents(
  table: HTMLElement,
  rowContents: string[][],
) {
  expect(table).toBeInTheDocument();
  const rows = within(table).getAllByRole("row");

  expect(rows).toHaveLength(rowContents.length);

  for (let rowNum = 0; rowNum < rows.length; rowNum++) {
    const cells = rows[rowNum].querySelectorAll("th, td");
    expect(cells).toHaveLength(rowContents[0].length);

    for (let colNum = 0; colNum < rowContents[rowNum].length; colNum++) {
      expect(cells[colNum]).toHaveTextContent(rowContents[rowNum][colNum]);
    }
  }
}

type UserEventInstance = {
  click: (element: Element) => Promise<void>;
};

/**
 * Picks an option in a `Combobox` (or form `SelectField`): opens it, then
 * clicks the option with this accessible name.
 */
export async function pickOption(
  user: UserEventInstance,
  combobox: HTMLElement,
  option: string | RegExp,
) {
  await user.click(combobox);
  await user.click(await screen.findByRole("option", { name: option }));
}

/** Toasts the Sonner toaster is showing, newest first. */
function shownToasts(): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>("[data-sonner-toast]"),
  );
}

/** The newest toast, or null when none is shown. */
export function queryToast(): HTMLElement | null {
  return shownToasts()[0] ?? null;
}

/** The newest toast; throws when none is shown. */
export function getToast(): HTMLElement {
  const shown = queryToast();
  if (!shown) throw new Error("Expected a toast to be shown, but none is.");
  return shown;
}

/** Waits for a toast to be shown and returns the newest. */
export function findToast(): Promise<HTMLElement> {
  return waitFor(getToast);
}
