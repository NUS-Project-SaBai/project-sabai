import { Toaster, toast } from "react-hot-toast";
import userEvent from "@testing-library/user-event";
import { trpc } from "@/utils/trpc";
import {
  render,
  screen,
  within,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import MedicationStockBasePage from "@/pages/medication-stock";
import {
  assertLoadingSpinner,
  assertTableContents,
} from "@/__tests__/utils/helper-functions";
import {
  MAX_SPLITS,
  MIN_SPLITS,
  STOCK_PAGE_SIZE,
} from "@/lib/constants/medicationStock";

beforeAll(() => {
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  window.HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
  window.HTMLElement.prototype.releasePointerCapture = vi.fn();
});

const MOCK_STOCK = [
  {
    id: 1,
    medicationBrandId: 1,
    quantity: 200,
    expiry: new Date("2026-05-21 09:30:00+00"),
    location: "Shelf 1",
    stockStatus: "active",
    remarks: "test remark",
    medicationBrandName: "Panadol",
    medicationActiveIngredientName: "Paracetamol",
  },
];

// Shapes stock rows like one page of the paginated list query.
function stockPage<T>(items: T[], total = items.length) {
  return { items, total };
}

// Mock tRPC
vi.mock("@/utils/trpc", () => ({
  trpc: {
    useUtils: vi.fn(() => ({
      medicationStockRouter: {
        listWithBrandAndActiveIngredient: {
          invalidate: vi.fn(),
        },
      },
    })),
    medicationStockRouter: {
      listWithBrandAndActiveIngredient: {
        useQuery: vi.fn(),
      },
      create: {
        useMutation: vi.fn(),
      },
      update: {
        useMutation: vi.fn(),
      },
      createSplits: {
        useMutation: vi.fn(),
      },
    },
    medicationBrandRouter: {
      listWithActiveIngredientName: {
        useQuery: vi.fn(),
      },
    },
    medicationActiveIngredientsRouter: {
      list: {
        useQuery: vi.fn(),
      },
    },
  },
}));

// The brand list gives each stock row its unit.
const MOCK_BRANDS = [
  {
    id: 1,
    name: "Panadol",
    activeIngredientId: 1,
    activeIngredientName: "Paracetamol",
    unitOfMeasurement: "tablets",
    remarks: null,
  },
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockTrpc = trpc as any;

let updateMockMutation: ReturnType<typeof vi.fn>;

/** The desktop table; phone cards repeat each row's actions. */
function inTable() {
  return within(screen.getByRole("table"));
}
let createSplitsMockMutation: ReturnType<typeof vi.fn>;

function renderPage() {
  return render(
    <>
      <MedicationStockBasePage />
      <Toaster />
    </>,
  );
}

describe("MedicationStockPage", () => {
  beforeEach(() => {
    toast.removeAll();

    updateMockMutation = vi.fn();
    createSplitsMockMutation = vi.fn();

    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockImplementation(
      () => ({
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      }),
    );

    mockTrpc.medicationStockRouter.createSplits.useMutation.mockReturnValue({
      mutate: createSplitsMockMutation,
      isPending: false,
    });

    mockTrpc.medicationBrandRouter.listWithActiveIngredientName.useQuery.mockReturnValue(
      { data: MOCK_BRANDS, isLoading: false },
    );

    mockTrpc.medicationActiveIngredientsRouter.list.useQuery.mockReturnValue({
      data: [],
      isLoading: false,
    });

    mockTrpc.medicationStockRouter.update.useMutation.mockReturnValue({
      mutate: updateMockMutation,
      isLoading: false,
    });
  });

  it("renders page title, breadcrumbs and the stock tabs", () => {
    renderPage();
    expect(
      screen.getByRole("heading", { name: "Medication Stock" }),
    ).toBeInTheDocument();

    const crumbs = within(
      screen.getByRole("navigation", { name: "Breadcrumb" }),
    );
    expect(
      crumbs.getAllByRole("listitem").map((item) => item.textContent),
    ).toEqual(["Home", "Medication Stock"]);
    expect(crumbs.getByRole("link", { name: "Home" })).toHaveAttribute(
      "href",
      "/",
    );

    // One Stock screen: tabs for stock, brands and active ingredients, with
    // how many of each there are.
    const tabs = within(
      screen.getByRole("navigation", { name: "Stock sections" }),
    );
    expect(tabs.getByRole("link", { name: /^Stock/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(tabs.getByRole("link", { name: /^Stock/ })).toHaveTextContent("1");
    expect(tabs.getByRole("link", { name: /^Brands/ })).toHaveAttribute(
      "href",
      "/medication-brands",
    );
    expect(
      tabs.getByRole("link", { name: /Active ingredients/ }),
    ).toHaveAttribute("href", "/medication-active-ingredients");
  });

  it("displays loading state", () => {
    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: undefined,
        isLoading: true,
      },
    );

    renderPage();

    assertLoadingSpinner("Loading stock...");
  });

  it("displays a message that there is no stock if there is no data", () => {
    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage([]),
        isLoading: false,
      },
    );

    renderPage();
    expect(
      screen.getByText(
        "No stock found. Seed the database or add a new record.",
      ),
    ).toBeInTheDocument();
  });

  it("displays stock in table", async () => {
    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    renderPage();
    const table = screen.getByRole("table");
    expect(table).toBeInTheDocument();
    assertTableContents(table, [
      [
        "Active Ingredient",
        "Brand",
        "Location",
        "Qty",
        "Expiry",
        "Status",
        "Remarks",
        "Actions",
      ],
      [
        "Paracetamol",
        "Panadol",
        "Shelf 1",
        "200 tablets",
        "21/05/2026",
        "active",
        "test remark",
        "EditSplit",
      ],
    ]);
  });

  it("does not show Edit or Split buttons for dispensed stock", () => {
    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage([{ ...MOCK_STOCK[0], stockStatus: "dispensed" }]),
        isLoading: false,
      },
    );

    renderPage();

    expect(screen.getByRole("cell", { name: "dispensed" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Edit" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Split" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Manage in Orders" }),
    ).not.toBeInTheDocument();
  });

  it("links to Orders instead of showing Edit and Split for reserved stock", () => {
    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage([{ ...MOCK_STOCK[0], stockStatus: "reserved" }]),
        isLoading: false,
      },
    );

    renderPage();

    expect(
      inTable().getByRole("link", { name: "Manage in Orders" }),
    ).toHaveAttribute("href", "/orders");
    expect(
      screen.queryByRole("button", { name: "Edit" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Split" }),
    ).not.toBeInTheDocument();
  });

  it.each(["active", "discarded", "donated"] as const)(
    "shows Edit and Split buttons for %s stock",
    (status) => {
      mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
        {
          data: stockPage([{ ...MOCK_STOCK[0], stockStatus: status }]),
          isLoading: false,
        },
      );

      renderPage();

      expect(
        inTable().getByRole("button", { name: "Edit" }),
      ).toBeInTheDocument();
      expect(
        inTable().getByRole("button", { name: "Split" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("link", { name: "Manage in Orders" }),
      ).not.toBeInTheDocument();
    },
  );

  it("shows an expired stock's expiry date in bold red", () => {
    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage([
          { ...MOCK_STOCK[0], expiry: new Date("2000-01-01T00:00:00Z") },
        ]),
        isLoading: false,
      },
    );

    renderPage();
    expect(screen.getByText("01/01/2000").closest(".font-bold")).toHaveClass(
      "text-red-700",
    );
    expect(screen.getByText("(expired)")).toHaveClass("sr-only");
  });

  it("does not highlight an expiry date that has not passed", () => {
    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage([
          { ...MOCK_STOCK[0], expiry: new Date("2999-01-01T00:00:00Z") },
        ]),
        isLoading: false,
      },
    );

    renderPage();
    expect(screen.getByText("01/01/2999").closest(".font-bold")).toBeNull();
    expect(screen.queryByText("(expired)")).not.toBeInTheDocument();
  });

  it("highlights low stock rows in red", () => {
    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage([{ ...MOCK_STOCK[0], isLowStock: true }]),
        isLoading: false,
      },
    );

    renderPage();
    const row = screen.getByRole("cell", { name: "Shelf 1" }).closest("tr")!;
    expect(within(row).getByText("Low")).toBeInTheDocument();
  });

  it("does not flag rows without a low-stock flag", () => {
    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage([{ ...MOCK_STOCK[0], isLowStock: false }]),
        isLoading: false,
      },
    );

    renderPage();
    const row = screen.getByRole("cell", { name: "Shelf 1" }).closest("tr")!;
    expect(within(row).queryByText("Low")).not.toBeInTheDocument();
  });

  it("flags only low-stock rows when displaying mixed stock", () => {
    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage([
          {
            ...MOCK_STOCK[0],
            id: 1,
            location: "Low stock shelf",
            isLowStock: true,
          },
          {
            ...MOCK_STOCK[0],
            id: 2,
            location: "Normal stock shelf",
            isLowStock: false,
          },
        ]),
        isLoading: false,
      },
    );

    renderPage();

    const lowStockRow = screen
      .getByRole("cell", { name: "Low stock shelf" })
      .closest("tr")!;
    const normalStockRow = screen
      .getByRole("cell", { name: "Normal stock shelf" })
      .closest("tr")!;

    expect(within(lowStockRow).getByText("Low")).toBeInTheDocument();
    expect(within(normalStockRow).queryByText("Low")).not.toBeInTheDocument();
  });

  describe("search and filters", () => {
    const DAY = 86_400_000;
    const mixedStock = [
      {
        ...MOCK_STOCK[0],
        id: 1,
        location: "Expired shelf",
        expiry: new Date(Date.now() - 30 * DAY),
        isLowStock: true,
      },
      {
        ...MOCK_STOCK[0],
        id: 2,
        location: "Soon shelf",
        expiry: new Date(Date.now() + 10 * DAY),
        isLowStock: false,
      },
      {
        ...MOCK_STOCK[0],
        id: 3,
        location: "Far shelf",
        medicationBrandName: "Calpol",
        expiry: new Date(Date.now() + 400 * DAY),
        isLowStock: false,
      },
    ];

    beforeEach(() => {
      mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
        { data: mixedStock, isLoading: false },
      );
    });

    function shownLocations() {
      return inTable()
        .getAllByRole("row")
        .slice(1)
        .map((row) => row.querySelectorAll("td")[2].textContent);
    }

    it("lists stock by active ingredient and earliest expiry", () => {
      renderPage();
      expect(shownLocations()).toEqual([
        "Expired shelf",
        "Soon shelf",
        "Far shelf",
      ]);
    });

    it("flags stock that expires soon with the days left", () => {
      renderPage();
      const row = inTable()
        .getByRole("cell", { name: "Soon shelf" })
        .closest("tr")!;
      expect(within(row).getByText(/\d+ d left/)).toBeInTheDocument();
      expect(within(row).queryByText("Expired")).not.toBeInTheDocument();
    });

    it("narrows the list to what the search matches", async () => {
      const user = userEvent.setup();
      renderPage();

      await user.type(
        screen.getByRole("searchbox", { name: "Search stock" }),
        "calpol",
      );

      expect(shownLocations()).toEqual(["Far shelf"]);
      expect(screen.getByText("1 of 3 rows")).toBeInTheDocument();
    });

    it("shows only the flagged stock, with counts on each filter", async () => {
      const user = userEvent.setup();
      renderPage();

      const filters = within(screen.getByRole("group", { name: "Show" }));
      expect(
        filters.getByRole("button", { name: /Expired/ }),
      ).toHaveTextContent("Expired1");

      await user.click(filters.getByRole("button", { name: /Expired/ }));
      expect(shownLocations()).toEqual(["Expired shelf"]);

      await user.click(filters.getByRole("button", { name: /Expiring soon/ }));
      expect(shownLocations()).toEqual(["Soon shelf"]);

      await user.click(filters.getByRole("button", { name: /Low stock/ }));
      expect(shownLocations()).toEqual(["Expired shelf"]);
    });

    it("offers to clear filters when nothing matches", async () => {
      const user = userEvent.setup();
      renderPage();

      await user.type(
        screen.getByRole("searchbox", { name: "Search stock" }),
        "nothing like this",
      );
      expect(
        screen.getByText("No stock matches these filters."),
      ).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Clear filters" }));
      expect(shownLocations()).toHaveLength(3);
    });
  });

  it("opens a modal to add new stock when the Add Stock button is clicked", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    mockTrpc.medicationBrandRouter.listWithActiveIngredientName.useQuery.mockReturnValue(
      {
        data: [],
        isLoading: false,
      },
    );

    mockTrpc.medicationStockRouter.create.useMutation.mockReturnValue({
      isPending: false,
    });
    renderPage();

    await user.click(screen.getByRole("button", { name: "Add Stock" }));

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Add New Stock" }),
    ).toBeInTheDocument();
  });

  it("only offers active, discarded and donated statuses when adding stock", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationBrandRouter.listWithActiveIngredientName.useQuery.mockReturnValue(
      {
        data: [],
        isLoading: false,
      },
    );

    mockTrpc.medicationStockRouter.create.useMutation.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    });

    renderPage();

    await user.click(screen.getByRole("button", { name: "Add Stock" }));

    const dialog = await screen.findByRole("dialog");
    const statusSelect = dialog.querySelector('select[name="stockStatus"]');

    expect(statusSelect).toBeInTheDocument();

    const options = statusSelect!.querySelectorAll("option:not([disabled])");

    expect(
      Array.from(options, (option) => option.textContent).filter(Boolean),
    ).toEqual(["active", "discarded", "donated"]);
  });

  it("closes the add new stock modal when the cross button or the cancel button is clicked", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    renderPage();
    // test cancel button
    await user.click(screen.getByRole("button", { name: "Add Stock" }));
    const dialog = await screen.findByRole("dialog");

    const cancelButton = within(dialog).getByRole("button", {
      name: "Cancel",
    });
    await user.click(cancelButton);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // test cross button
    await user.click(screen.getByRole("button", { name: "Add Stock" }));
    const dialogSecond = await screen.findByRole("dialog");

    const closeButton = within(dialogSecond).getByRole("button", {
      name: "Close",
    });
    await user.click(closeButton);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("only allows positive numeric inputs in quantity field in add new stock modal", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    mockTrpc.medicationBrandRouter.listWithActiveIngredientName.useQuery.mockReturnValue(
      {
        data: [
          {
            id: 1,
            name: "Panadol",
            activeIngredientName: "Paracetamol 500mg",
          },
        ],
        isLoading: false,
      },
    );

    mockTrpc.medicationStockRouter.create.useMutation.mockReturnValue({
      isPending: false,
    });

    renderPage();
    await user.click(screen.getByRole("button", { name: "Add Stock" }));

    const dialog = await screen.findByRole("dialog");

    const locationInput = dialog.querySelector('input[name="location"]');
    const quantityInput = dialog.querySelector('input[name="quantity"]');
    const expiryInput = dialog.querySelector('input[name="expiry"]');

    expect(locationInput).toBeInTheDocument();
    expect(quantityInput).toBeInTheDocument();
    expect(expiryInput).toBeInTheDocument();

    const brandIdSelect = dialog.querySelector(
      'select[name="medicationBrandId"]',
    );
    const statusSelect = dialog.querySelector('select[name="stockStatus"]');

    expect(brandIdSelect).toBeInTheDocument();
    expect(statusSelect).toBeInTheDocument();

    await user.type(locationInput!, "valid location");
    fireEvent.change(expiryInput!, { target: { value: "2026-12-31" } });
    await user.selectOptions(brandIdSelect!, "1");
    await user.selectOptions(statusSelect!, "active");

    await user.type(quantityInput!, "-1");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Please input only positive values."));

    await user.clear(quantityInput!);
    await user.type(quantityInput!, "0");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Please input only positive values."));
  });

  it("closes the new stock modal, displays a success toast, and refreshes the list when valid new stock is added", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    mockTrpc.medicationBrandRouter.listWithActiveIngredientName.useQuery.mockReturnValue(
      {
        data: [
          {
            id: 1,
            name: "Panadol",
            activeIngredientName: "Paracetamol 500mg",
          },
        ],
        isLoading: false,
      },
    );

    mockTrpc.medicationStockRouter.create.useMutation.mockImplementation(
      ({ onSuccess }: { onSuccess: () => void }) => {
        return {
          mutate: vi.fn(() => {
            onSuccess?.();
          }),
          isLoading: false,
        };
      },
    );

    renderPage();

    await user.click(screen.getByRole("button", { name: "Add Stock" }));

    const dialog = await screen.findByRole("dialog");

    const locationInput = dialog.querySelector('input[name="location"]');
    const quantityInput = dialog.querySelector('input[name="quantity"]');
    const expiryInput = dialog.querySelector('input[name="expiry"]');

    expect(locationInput).toBeInTheDocument();
    expect(quantityInput).toBeInTheDocument();
    expect(expiryInput).toBeInTheDocument();

    const brandIdSelect = dialog.querySelector(
      'select[name="medicationBrandId"]',
    );
    const statusSelect = dialog.querySelector('select[name="stockStatus"]');

    expect(brandIdSelect).toBeInTheDocument();
    expect(statusSelect).toBeInTheDocument();

    await user.type(locationInput!, "valid location");
    await user.type(quantityInput!, "100");
    fireEvent.change(expiryInput!, { target: { value: "2026-12-31" } });
    await user.selectOptions(brandIdSelect!, "1");
    await user.selectOptions(statusSelect!, "active");

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Successfully created!",
    );
  });

  // Stock editing

  it("opens the edit dialog when the edit button is clicked", async () => {
    const user = userEvent.setup();
    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    const screen = renderPage();
    expect(
      document.querySelector('input[name="location"]'),
    ).not.toBeInTheDocument();

    await user.click(inTable().getByRole("button", { name: "Edit" }));

    // Location field (free text input) and remarks field (free text textarea)
    const dialog = await screen.findByRole("dialog");
    expect(dialog.querySelector('input[name="location"]')).toHaveValue(
      MOCK_STOCK[0].location,
    );
    expect(dialog.querySelector('textarea[name="remarks"]')).toHaveValue(
      MOCK_STOCK[0].remarks,
    );

    // Dropdown field (Radix select trigger)
    expect(screen.getByRole("combobox")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it("only offers active, discarded and donated statuses when editing stock", async () => {
    const user = userEvent.setup();

    renderPage();

    await user.click(inTable().getByRole("button", { name: "Edit" }));

    const statusSelect = screen.getByRole("combobox");

    await user.click(statusSelect);

    expect(
      (await screen.findAllByRole("option")).map(
        (option) => option.textContent,
      ),
    ).toEqual(["active", "discarded", "donated"]);

    await user.keyboard("{Escape}");
  });

  it("disallows saves if the Save button is clicked when no fields are dirty", async () => {
    const user = userEvent.setup();
    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    const screen = renderPage();
    await user.click(inTable().getByRole("button", { name: "Edit" }));

    await user.click(screen.getByRole("button", { name: "Save" }));

    const toastEl = await screen.findByRole("status");
    expect(toastEl).toHaveTextContent("No fields changed!");
  });

  it("saves when location field has been dirtied and saved", async () => {
    const user = userEvent.setup();
    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    mockTrpc.medicationStockRouter.update.useMutation.mockImplementation(
      ({ onSuccess }: { onSuccess: () => void }) => {
        return {
          mutate: vi.fn(() => {
            onSuccess?.();
          }),
          isLoading: false,
        };
      },
    );

    const screen = renderPage();

    await user.click(inTable().getByRole("button", { name: "Edit" }));

    const locationInput = document.querySelector('input[name="location"]');

    await user.type(locationInput!, "valid location");

    await user.click(screen.getByRole("button", { name: "Save" }));

    const toastEl = await screen.findByRole("status");
    expect(toastEl).toHaveTextContent("Successfully updated!");
  });

  it("saves when remarks field has been dirtied and saved", async () => {
    const user = userEvent.setup();
    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    mockTrpc.medicationStockRouter.update.useMutation.mockImplementation(
      ({ onSuccess }: { onSuccess: () => void }) => {
        return {
          mutate: vi.fn(() => {
            onSuccess?.();
          }),
          isLoading: false,
        };
      },
    );

    const screen = renderPage();

    await user.click(inTable().getByRole("button", { name: "Edit" }));

    const remarksInput = document.querySelector('textarea[name="remarks"]');

    await user.type(remarksInput!, "valid remarks");

    await user.click(screen.getByRole("button", { name: "Save" }));

    const toastEl = await screen.findByRole("status");
    expect(toastEl).toHaveTextContent("Successfully updated!");
  });

  it("saves when stock status dropdown has been dirtied and saved", async () => {
    const user = userEvent.setup();
    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    mockTrpc.medicationStockRouter.update.useMutation.mockImplementation(
      ({ onSuccess }: { onSuccess: () => void }) => {
        return {
          mutate: vi.fn(() => {
            onSuccess?.();
          }),
          isLoading: false,
        };
      },
    );

    const screen = renderPage();

    await user.click(inTable().getByRole("button", { name: "Edit" }));

    const statusSelect = screen.getByRole("combobox");

    await user.click(statusSelect);
    await user.click(await screen.findByRole("option", { name: "donated" }));

    await user.click(screen.getByRole("button", { name: "Save" }));

    const toastEl = await screen.findByRole("status");
    expect(toastEl).toHaveTextContent("Successfully updated!");
  });

  it("shows an error toast if an error occurs during update", async () => {
    const user = userEvent.setup();
    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    const mockError = new Error("Mock test error");

    mockTrpc.medicationStockRouter.update.useMutation.mockImplementation(
      ({ onError }: { onError: (err: Error) => void }) => {
        return {
          mutate: vi.fn(() => {
            onError?.(mockError);
          }),
          isLoading: false,
        };
      },
    );

    const screen = renderPage();

    await user.click(inTable().getByRole("button", { name: "Edit" }));

    const remarksInput = document.querySelector('textarea[name="remarks"]');

    await user.type(remarksInput!, "valid remarks");

    await user.click(screen.getByRole("button", { name: "Save" }));

    const toastEl = await screen.findByRole("status");
    expect(toastEl).toHaveTextContent(
      "An error has occurred while updating the stock. Refresh and try again.",
    );
  });

  it("does not include locked fields in mutation payload", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    renderPage();
    await user.click(inTable().getByRole("button", { name: "Edit" }));

    const locationInput = document.querySelector('input[name="location"]');
    await user.type(locationInput!, " New Shelf");

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(updateMockMutation).toHaveBeenCalledTimes(1);

    const payload = updateMockMutation.mock.calls[0][0];

    expect(payload).toHaveProperty("id", MOCK_STOCK[0].id);
    expect(payload).toHaveProperty("location", "Shelf 1 New Shelf");

    expect(payload).not.toHaveProperty("quantity");
    expect(payload).not.toHaveProperty("expiry");
    expect(payload).not.toHaveProperty("medicationBrandId");
    expect(payload).not.toHaveProperty("medicationBrandName");
    expect(payload).not.toHaveProperty("medicationActiveIngredientName");
  });

  it("discards edits and resets the dirty state when Cancel is clicked", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    renderPage();
    await user.click(inTable().getByRole("button", { name: "Edit" }));

    const locationInput = document.querySelector(
      'input[name="location"]',
    ) as HTMLInputElement;

    await user.clear(locationInput);
    await user.type(locationInput, "Temporary Shelf");
    expect(locationInput.value).toBe("Temporary Shelf");

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() =>
      expect(
        document.querySelector('input[name="location"]'),
      ).not.toBeInTheDocument(),
    );
    expect(inTable().getByText(MOCK_STOCK[0].location)).toBeInTheDocument();
    expect(updateMockMutation).not.toHaveBeenCalled();
  });

  // Stock splitting

  // opens the splitting modal and adds 2 distinct splits whose quantities add
  // up to the parent stock's quantity
  async function addValidSplits(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await inTable().findByRole("button", { name: "Split" }));

    await user.click(await screen.findByRole("button", { name: "Add Split" }));
    await user.click(await screen.findByRole("button", { name: "Add Split" }));

    const dialog = screen.getByRole("dialog");
    const childSplitsTable = within(dialog).getAllByRole("table")[1];

    const locationInputs = within(childSplitsTable).getAllByDisplayValue(
      MOCK_STOCK[0].location,
    );
    const quantityInputs = within(childSplitsTable).getAllByDisplayValue(
      String(MOCK_STOCK[0].quantity),
    );

    const halfQty = Math.floor(MOCK_STOCK[0].quantity / 2);
    const remainingQty = MOCK_STOCK[0].quantity - halfQty;

    await user.clear(locationInputs[0]);
    await user.type(locationInputs[0], "Location A");
    await user.clear(quantityInputs[0]);
    await user.type(quantityInputs[0], String(halfQty));

    await user.clear(locationInputs[1]);
    await user.type(locationInputs[1], "Location B");
    await user.clear(quantityInputs[1]);
    await user.type(quantityInputs[1], String(remainingQty));

    return { halfQty, remainingQty };
  }

  it("opens a 'Split Stock' modal with the parent stock details, 'Add Split' button, and 'Confirm' button when the split button is clicked", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );
    renderPage();

    await user.click(inTable().getByRole("button", { name: "Split" }));

    await waitFor(() => {
      const dialog = screen.getByRole("dialog");
      expect(screen.getByText("Split Stock")).toBeInTheDocument();
      expect(screen.getByText("Parent stock details")).toBeInTheDocument();
      const parentStockTable = within(dialog).getByRole("table");

      assertTableContents(parentStockTable, [
        ["Location:", MOCK_STOCK[0].location],
        ["Active Ingredient", MOCK_STOCK[0].medicationActiveIngredientName],
        ["Brand Name", MOCK_STOCK[0].medicationBrandName],
        ["Quantity", String(MOCK_STOCK[0].quantity)],
        ["Status:", MOCK_STOCK[0].stockStatus],
        ["Remarks", MOCK_STOCK[0].remarks],
      ]);
      expect(
        screen.getByRole("button", { name: "Add Split" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Confirm" }),
      ).toBeInTheDocument();
    });
  });

  it("shows 'Add a split to begin' only when there are 0 child stocks added", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );
    renderPage();

    await user.click(await inTable().findByRole("button", { name: "Split" }));

    expect(screen.getByText("Add a split to begin.")).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Add Split" }));

    await waitFor(() => {
      expect(
        screen.queryByText("Add a split to begin."),
      ).not.toBeInTheDocument();
    });
  });

  it("creates a new child stock component with corresponding split indexes, with editable components for all editable fields, default values copying the parent stock, when the 'Add Split' button is clicked", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    renderPage();
    await user.click(await inTable().findByRole("button", { name: "Split" }));
    await user.click(await screen.findByRole("button", { name: "Add Split" }));

    await waitFor(() => {
      const dialog = screen.getByRole("dialog");
      const childSplitsTable = within(dialog).getAllByRole("table")[1];

      // index starts at 1
      expect(
        within(childSplitsTable).getByRole("cell", { name: "1" }),
      ).toBeInTheDocument();

      // editablecell populated with default parent values
      const locationInput = within(childSplitsTable).getByDisplayValue(
        MOCK_STOCK[0].location,
      );
      const statusSelect = within(childSplitsTable).getByDisplayValue(
        MOCK_STOCK[0].stockStatus,
      );
      const quantityInput = within(childSplitsTable).getByDisplayValue(
        String(MOCK_STOCK[0].quantity),
      );
      const remarksInput = within(childSplitsTable).getByDisplayValue(
        MOCK_STOCK[0].remarks,
      );

      expect(locationInput).toBeInTheDocument();
      expect(statusSelect).toBeInTheDocument();
      expect(quantityInput).toBeInTheDocument();
      expect(remarksInput).toBeInTheDocument();
    });
  });

  it("removes the split when its remove button is clicked", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    renderPage();
    await user.click(await inTable().findByRole("button", { name: "Split" }));

    await user.click(await screen.findByRole("button", { name: "Add Split" }));
    await user.click(await screen.findByRole("button", { name: "Add Split" }));

    const dialog = screen.getByRole("dialog");
    const removeButtons = within(dialog).getAllByRole("button", {
      name: /Remove split/,
    });
    expect(removeButtons).toHaveLength(2);

    await user.click(removeButtons[0]);

    await waitFor(() => {
      const updatedRemoveButtons = within(dialog).getAllByRole("button", {
        name: /Remove split/,
      });
      expect(updatedRemoveButtons).toHaveLength(1);
    });
  });

  it("shows the counter upfront and updates it when splits are added or removed", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    renderPage();
    await user.click(await inTable().findByRole("button", { name: "Split" }));

    const dialog = await screen.findByRole("dialog");
    const counter = within(dialog).getByText(/splits added/);
    const addSplitButton = within(dialog).getByRole("button", {
      name: "Add Split",
    });

    const expectCount = (count: number) => {
      expect(counter).toHaveTextContent(
        `${count}/${MAX_SPLITS} splits added (min. ${MIN_SPLITS} splits required!)`,
      );
    };

    expectCount(0);

    await user.click(addSplitButton);
    expectCount(1);

    await user.click(addSplitButton);
    expectCount(2);

    await user.click(
      within(dialog).getAllByRole("button", { name: /Remove split/ })[0],
    );
    expectCount(1);

    await user.click(
      within(dialog).getByRole("button", { name: /Remove split/ }),
    );
    expectCount(0);
  });

  it("disables Add Split button when there are exactly MAX_SPLITS splits, then re-enables it after a split is removed", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    renderPage();
    await user.click(await inTable().findByRole("button", { name: "Split" }));

    const addSplitButton = await screen.findByRole("button", {
      name: "Add Split",
    });
    const limitErrorMessage = `Maximum of ${MAX_SPLITS} splits reached!`;

    for (let i = 0; i < MAX_SPLITS; i++) {
      await user.click(addSplitButton);
    }

    expect(addSplitButton).toBeDisabled();
    expect(screen.getByText(limitErrorMessage)).toBeInTheDocument();

    const dialog = screen.getByRole("dialog");
    const removeButtons = within(dialog).getAllByRole("button", {
      name: /Remove split/,
    });
    expect(removeButtons).toHaveLength(MAX_SPLITS);

    await user.click(removeButtons[0]);

    expect(addSplitButton).toBeEnabled();
    expect(screen.queryByText(limitErrorMessage)).not.toBeInTheDocument();
    expect(
      within(dialog).getAllByRole("button", { name: /Remove split/ }),
    ).toHaveLength(MAX_SPLITS - 1);
  });

  it("rejects when confirming the split if there are less than 2 child stock", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    render(<MedicationStockBasePage />);

    await user.click(await inTable().findByRole("button", { name: "Split" }));
    await user.click(await screen.findByRole("button", { name: "Add Split" }));

    await user.click(screen.getByRole("button", { name: "Confirm" }));

    expect(createSplitsMockMutation).not.toHaveBeenCalled();
  });

  it("rejects when the total quantity of child splits do not equal the quantity in the parent split", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    renderPage();
    await user.click(await inTable().findByRole("button", { name: "Split" }));

    await user.click(await screen.findByRole("button", { name: "Add Split" }));
    await user.click(await screen.findByRole("button", { name: "Add Split" }));

    await user.click(screen.getByRole("button", { name: "Confirm" }));

    expect(createSplitsMockMutation).not.toHaveBeenCalled();
  });

  it("rejects when splits are not distinct from each other", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    renderPage();
    await user.click(await inTable().findByRole("button", { name: "Split" }));

    await user.click(await screen.findByRole("button", { name: "Add Split" }));
    await user.click(await screen.findByRole("button", { name: "Add Split" }));

    const dialog = screen.getByRole("dialog");
    const childSplitsTable = within(dialog).getAllByRole("table")[1];
    const quantityInputs = within(childSplitsTable).getAllByDisplayValue(
      String(MOCK_STOCK[0].quantity),
    );

    const halfQuantity = Math.floor(MOCK_STOCK[0].quantity / 2);
    await user.clear(quantityInputs[0]);
    await user.type(quantityInputs[0], String(halfQuantity));
    await user.clear(quantityInputs[1]);
    await user.type(
      quantityInputs[1],
      String(MOCK_STOCK[0].quantity - halfQuantity),
    );

    await user.click(screen.getByRole("button", { name: "Confirm" }));

    expect(createSplitsMockMutation).not.toHaveBeenCalled();
  });

  it("creates new child stock entries in the table and closes the modal when the split succeeds", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    mockTrpc.medicationStockRouter.createSplits.useMutation.mockImplementation(
      ({ onSuccess }: { onSuccess: () => void }) => {
        createSplitsMockMutation.mockImplementation(() => {
          onSuccess?.();
        });

        return {
          mutate: createSplitsMockMutation,
          isPending: false,
        };
      },
    );

    renderPage();
    const { halfQty, remainingQty } = await addValidSplits(user);

    await user.click(screen.getByRole("button", { name: "Confirm" }));

    expect(createSplitsMockMutation).toHaveBeenCalledWith({
      parentId: MOCK_STOCK[0].id,
      splits: [
        {
          location: "Location A",
          stockStatus: MOCK_STOCK[0].stockStatus,
          quantity: halfQty,
          remarks: MOCK_STOCK[0].remarks ?? undefined,
        },
        {
          location: "Location B",
          stockStatus: MOCK_STOCK[0].stockStatus,
          quantity: remainingQty,
          remarks: MOCK_STOCK[0].remarks ?? undefined,
        },
      ],
    });

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("shows an error toast and keeps the modal open if an error occurs during the split", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage(MOCK_STOCK),
        isLoading: false,
      },
    );

    const mockError = new Error("Mock test error");

    mockTrpc.medicationStockRouter.createSplits.useMutation.mockImplementation(
      ({ onError }: { onError: (err: Error) => void }) => {
        createSplitsMockMutation.mockImplementation(() => {
          onError?.(mockError);
        });

        return {
          mutate: createSplitsMockMutation,
          isPending: false,
        };
      },
    );

    renderPage();
    await addValidSplits(user);

    await user.click(screen.getByRole("button", { name: "Confirm" }));

    expect(createSplitsMockMutation).toHaveBeenCalled();

    const toastEl = screen.getByRole("status");
    expect(toastEl).toBeInTheDocument();
    expect(toastEl).toHaveTextContent(
      "An error occurred while splitting stock.",
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  describe("search", () => {
    it("searches all stock and resets pagination when changed or cleared", async () => {
      const user = userEvent.setup();
      const query =
        mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient
          .useQuery;
      query.mockImplementation(({ search }: { search?: string }) => ({
        data: stockPage(
          search ? [] : MOCK_STOCK,
          search ? 0 : STOCK_PAGE_SIZE * 3,
        ),
        isLoading: false,
      }));
      renderPage();
      await user.click(screen.getByRole("button", { name: "Next" }));
      expect(query.mock.lastCall[0].page).toBe(2);

      const search = screen.getByRole("textbox", {
        name: "Search medication stock",
      });
      await user.type(search, "  panadol  ");
      expect(query.mock.lastCall[0]).toEqual({
        page: 1,
        pageSize: STOCK_PAGE_SIZE,
        search: "panadol",
      });
      expect(
        screen.getByText("No stock matches your search."),
      ).toBeInTheDocument();
      expect(screen.queryByText("Panadol")).not.toBeInTheDocument();
      expect(updateMockMutation).not.toHaveBeenCalled();
      expect(createSplitsMockMutation).not.toHaveBeenCalled();

      await user.keyboard("{Escape}");
      expect(search).toHaveValue("");
      expect(query.mock.lastCall[0]).toEqual({
        page: 1,
        pageSize: STOCK_PAGE_SIZE,
      });
      expect(screen.getByText("Panadol")).toBeInTheDocument();
    });
  });

  describe("pagination", () => {
    const stockQueryMock = () =>
      mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery;

    function lastRequestedPage() {
      return stockQueryMock().mock.lastCall[0];
    }

    it("requests the first page on load", () => {
      renderPage();

      expect(lastRequestedPage()).toEqual({
        page: 1,
        pageSize: STOCK_PAGE_SIZE,
      });
    });

    it("shows the rows on the page and the total", () => {
      stockQueryMock().mockReturnValue({
        data: stockPage(MOCK_STOCK, STOCK_PAGE_SIZE * 2 + 5),
        isLoading: false,
      });

      renderPage();

      expect(
        screen.getByText(
          `Showing 1–${STOCK_PAGE_SIZE} of ${STOCK_PAGE_SIZE * 2 + 5}`,
        ),
      ).toBeInTheDocument();
      expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();
    });

    it("moves between pages with Next and Previous", async () => {
      const user = userEvent.setup();
      stockQueryMock().mockReturnValue({
        data: stockPage(MOCK_STOCK, STOCK_PAGE_SIZE * 2 + 5),
        isLoading: false,
      });

      renderPage();
      const previous = screen.getByRole("button", { name: "Previous" });
      const next = screen.getByRole("button", { name: "Next" });

      expect(previous).toBeDisabled();

      await user.click(next);
      expect(lastRequestedPage()).toEqual({
        page: 2,
        pageSize: STOCK_PAGE_SIZE,
      });
      expect(screen.getByText("Page 2 of 3")).toBeInTheDocument();

      await user.click(next);
      expect(lastRequestedPage().page).toBe(3);
      expect(next).toBeDisabled();
      expect(
        screen.getByText(
          `Showing ${STOCK_PAGE_SIZE * 2 + 1}–${STOCK_PAGE_SIZE * 2 + 5} of ${STOCK_PAGE_SIZE * 2 + 5}`,
        ),
      ).toBeInTheDocument();

      await user.click(previous);
      expect(lastRequestedPage().page).toBe(2);
    });

    it("disables both buttons when everything fits on one page", () => {
      renderPage();

      expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    });

    it("moves back to the last page when the total shrinks below the current page", async () => {
      const user = userEvent.setup();
      let total = STOCK_PAGE_SIZE * 2 + 5;
      stockQueryMock().mockImplementation(() => ({
        data: stockPage(MOCK_STOCK, total),
        isLoading: false,
      }));

      const { rerender } = renderPage();
      await user.click(screen.getByRole("button", { name: "Next" }));
      await user.click(screen.getByRole("button", { name: "Next" }));
      expect(lastRequestedPage().page).toBe(3);

      total = STOCK_PAGE_SIZE + 5;
      rerender(
        <>
          <MedicationStockBasePage />
          <Toaster />
        </>,
      );

      await waitFor(() => expect(lastRequestedPage().page).toBe(2));
      expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
    });

    it("dims the table while the next page loads", () => {
      stockQueryMock().mockReturnValue({
        data: stockPage(MOCK_STOCK),
        isLoading: false,
        isPlaceholderData: true,
      });

      renderPage();

      const table = screen.getByRole("table");
      expect(table).toHaveClass("opacity-60");
      expect(table).toHaveAttribute("aria-busy", "true");
    });
  });

  test("displays strength beside the ingredient while editing and saving original remarks", async () => {
    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage([{ ...MOCK_STOCK[0], remarks: "100mg; keep dry" }]),
        isLoading: false,
      },
    );
    const user = userEvent.setup();
    renderPage();
    expect(
      screen.getByRole("cell", { name: "Paracetamol (100mg)" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "keep dry" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByDisplayValue("100mg; keep dry")).toBeInTheDocument();
    await user.clear(screen.getByDisplayValue("Shelf 1"));
    await user.type(
      document.querySelector('input[name="location"]')!,
      "Shelf 2",
    );
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(updateMockMutation).toHaveBeenCalledWith(
      expect.objectContaining({
        location: "Shelf 2",
        remarks: "100mg; keep dry",
      }),
    );
  });
});
