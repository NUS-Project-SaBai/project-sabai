import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MedicationBrandsBasePage from "@/pages/medication-brands";
import { trpc } from "@/utils/trpc";
import {
  assertLoadingSpinner,
  assertTableContents,
} from "@/__tests__/utils/helper-functions";
import { Toaster, toast } from "react-hot-toast";

beforeAll(() => {
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  window.HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
  window.HTMLElement.prototype.releasePointerCapture = vi.fn();
});

const mockActiveIngredients = [
  {
    id: 1,
    name: "Paracetamol",
    unitOfMeasurement: "mg",
    fallBelow: 3000,
    remarks: "test",
  },
  {
    id: 2,
    name: "Ibuprofen",
    unitOfMeasurement: "tablets",
    fallBelow: 100,
    remarks: null,
  },
];

const mockBrands = [
  {
    id: 1,
    name: "Panadol",
    activeIngredientId: 1,
    activeIngredientName: "Paracetamol",
    unitOfMeasurement: "mg",
    remarks: "test",
  },
];

vi.mock("@/utils/trpc", () => ({
  trpc: {
    useUtils: vi.fn(() => ({
      medicationBrandRouter: {
        listWithActiveIngredientName: {
          invalidate: vi.fn(),
        },
      },
    })),
    medicationBrandRouter: {
      listWithActiveIngredientName: {
        useQuery: vi.fn(),
      },
      create: {
        useMutation: vi.fn(),
      },
      update: {
        useMutation: vi.fn(),
      },
      delete: {
        useMutation: vi.fn(),
      },
    },
    medicationActiveIngredientsRouter: {
      list: {
        useQuery: vi.fn(),
      },
    },
    medicationStockRouter: {
      listWithBrandAndActiveIngredient: {
        useQuery: vi.fn(),
      },
    },
  },
}));

// Panadol has 500 mg on the shelf; reserved stock does not count.
const mockStock = [
  {
    id: 1,
    medicationBrandId: 1,
    quantity: 300,
    stockStatus: "active",
    expiry: new Date("2999-01-01T00:00:00Z"),
  },
  {
    id: 2,
    medicationBrandId: 1,
    quantity: 200,
    stockStatus: "active",
    expiry: new Date("2999-01-01T00:00:00Z"),
  },
  {
    id: 3,
    medicationBrandId: 1,
    quantity: 50,
    stockStatus: "reserved",
    expiry: new Date("2999-01-01T00:00:00Z"),
  },
];

/** Shapes stock like one page of the paginated list query (and feeds tab totals). */
function stockPage<T>(items: T[], total = items.length) {
  return { items, total };
}

/** The desktop table; phone cards repeat each row's actions. */
function inTable() {
  return within(screen.getByRole("table"));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockTrpc = trpc as any;

describe("MedicationBrandsBasePage", () => {
  const invalidate = vi.fn();

  beforeEach(() => {
    toast.dismissAll();

    mockTrpc.useUtils.mockReturnValue({
      medicationBrandRouter: {
        listWithActiveIngredientName: { invalidate },
      },
    });

    mockTrpc.medicationBrandRouter.create.useMutation.mockReturnValue({
      mutate: vi.fn(),
    });

    mockTrpc.medicationBrandRouter.update.useMutation.mockReturnValue({
      mutate: vi.fn(),
    });

    mockTrpc.medicationBrandRouter.delete.useMutation.mockReturnValue({
      mutate: vi.fn(),
    });

    mockTrpc.medicationBrandRouter.listWithActiveIngredientName.useQuery.mockReturnValue(
      {
        data: mockBrands,
        isLoading: false,
        isError: false,
      },
    );

    mockTrpc.medicationActiveIngredientsRouter.list.useQuery.mockReturnValue({
      data: mockActiveIngredients,
      isLoading: false,
      isError: false,
    });

    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      { data: stockPage(mockStock), isLoading: false, isError: false },
    );
  });

  afterEach(() => {
    toast.dismissAll();
  });

  it("renders page title and breadcrumbs", () => {
    render(<MedicationBrandsBasePage />);

    expect(
      screen.getByRole("heading", { name: "Medication Stock" }),
    ).toBeInTheDocument();

    const crumbs = within(
      screen.getByRole("navigation", { name: "Breadcrumb" }),
    );
    expect(
      crumbs.getAllByRole("listitem").map((item) => item.textContent),
    ).toEqual(["Home", "Medication Stock", "Brands"]);
    expect(
      crumbs.getByRole("link", { name: "Medication Stock" }),
    ).toHaveAttribute("href", "/medication-stock");

    const tabs = within(
      screen.getByRole("navigation", { name: "Stock sections" }),
    );
    expect(tabs.getByRole("link", { name: /^Brands/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
    // Counts: 3 stock rows, 1 brand, 2 active ingredients.
    expect(tabs.getByRole("link", { name: /^Stock/ })).toHaveTextContent("3");
    expect(tabs.getByRole("link", { name: /^Brands/ })).toHaveTextContent("1");
    expect(
      tabs.getByRole("link", { name: /Active ingredients/ }),
    ).toHaveTextContent("2");
  });

  it("displays loading state", () => {
    mockTrpc.medicationBrandRouter.listWithActiveIngredientName.useQuery.mockReturnValue(
      {
        data: undefined,
        isLoading: true,
        isError: false,
      },
    );

    render(<MedicationBrandsBasePage />);

    assertLoadingSpinner("Loading brands...");
  });

  it("displays an empty-state message when there are no brands", () => {
    mockTrpc.medicationBrandRouter.listWithActiveIngredientName.useQuery.mockReturnValue(
      {
        data: [],
        isLoading: false,
        isError: false,
      },
    );

    render(<MedicationBrandsBasePage />);

    expect(
      screen.getByText(
        "No medication brands found. Seed the database or add a new record.",
      ),
    ).toBeInTheDocument();
  });

  it("displays brands and active ingredient details in the table", () => {
    render(<MedicationBrandsBasePage />);

    assertTableContents(screen.getByRole("table"), [
      ["Brand", "Active Ingredient", "Unit", "Available", "Remarks", "Actions"],
      ["Panadol", "Paracetamol", "mg", "500 mg", "test", "EditDelete"],
    ]);
  });

  it("opens the brand in an edit dialog when Edit is clicked", async () => {
    const user = userEvent.setup();
    render(<MedicationBrandsBasePage />);

    expect(inTable().getByText("Panadol")).toBeInTheDocument();
    expect(inTable().getByText("Paracetamol")).toBeInTheDocument();
    expect(
      document.querySelector('input[name="name"]'),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(
      inTable().getByRole("button", { name: "Delete" }),
    ).toBeInTheDocument();

    await user.click(inTable().getByRole("button", { name: "Edit" }));

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: "Edit Brand" }),
    ).toBeInTheDocument();
    expect(dialog.querySelector('input[name="name"]')).toHaveValue("Panadol");
    expect(dialog.querySelector('textarea[name="remarks"]')).toHaveValue(
      "test",
    );
    expect(within(dialog).getByRole("combobox")).toHaveTextContent(
      "Paracetamol",
    );

    // The unit comes from the ingredient and is not edited here.
    expect(within(dialog).getByText("mg")).toBeInTheDocument();
    expect(
      dialog.querySelector('input[name="unitOfMeasurement"]'),
    ).not.toBeInTheDocument();

    expect(
      within(dialog).getByRole("button", { name: "Save" }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: "Cancel" }),
    ).toBeInTheDocument();
  });

  it("discards edits and returns to normal state when Cancel is clicked", async () => {
    const user = userEvent.setup();
    render(<MedicationBrandsBasePage />);

    await user.click(inTable().getByRole("button", { name: "Edit" }));

    const nameInput =
      document.querySelector<HTMLInputElement>('input[name="name"]')!;

    await user.clear(nameInput);
    await user.type(nameInput, "Unsaved Brand");

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(inTable().getByText("Panadol")).toBeInTheDocument();
    expect(screen.queryByText("Unsaved Brand")).not.toBeInTheDocument();
    expect(
      document.querySelector('input[name="name"]'),
    ).not.toBeInTheDocument();
    expect(inTable().getByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(
      inTable().getByRole("button", { name: "Delete" }),
    ).toBeInTheDocument();
  });

  it("displays a toast rejecting edits when no field changed", async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();

    mockTrpc.medicationBrandRouter.update.useMutation.mockReturnValue({
      mutate,
    });

    render(
      <>
        <MedicationBrandsBasePage />
        <Toaster />
      </>,
    );

    await user.click(inTable().getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "No form field changed!",
    );
    expect(mutate).not.toHaveBeenCalled();
  });

  it("treats an edit that was typed and then undone as no change", async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();

    mockTrpc.medicationBrandRouter.update.useMutation.mockReturnValue({
      mutate,
    });

    render(
      <>
        <MedicationBrandsBasePage />
        <Toaster />
      </>,
    );

    await user.click(inTable().getByRole("button", { name: "Edit" }));
    const nameInput = document.querySelector('input[name="name"]')!;
    await user.type(nameInput, "X");
    await user.type(nameInput, "{Backspace}");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "No form field changed!",
    );
    expect(mutate).not.toHaveBeenCalled();
  });

  it("displays a success toast and refreshes the list after a valid edit", async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();

    mockTrpc.medicationBrandRouter.update.useMutation.mockImplementation(
      ({ onSuccess }: { onSuccess: () => void }) => ({
        mutate: mutate.mockImplementation(() => onSuccess()),
      }),
    );

    render(
      <>
        <MedicationBrandsBasePage />
        <Toaster />
      </>,
    );

    await user.click(inTable().getByRole("button", { name: "Edit" }));

    const nameInput =
      document.querySelector<HTMLInputElement>('input[name="name"]')!;

    await user.clear(nameInput);
    await user.type(nameInput, "Updated Brand");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(mutate).toHaveBeenCalledWith({
      id: 1,
      name: "Updated Brand",
      activeIngredientId: 1,
      remarks: "test",
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Successfully updated!",
    );
    expect(invalidate).toHaveBeenCalledOnce();
  });

  it("updates the ingredient foreign key and displays its unit", async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();

    mockTrpc.medicationBrandRouter.update.useMutation.mockReturnValue({
      mutate,
    });

    render(<MedicationBrandsBasePage />);

    await user.click(inTable().getByRole("button", { name: "Edit" }));

    const dropdown = screen.getByRole("combobox");

    expect(dropdown).toHaveTextContent("Paracetamol");

    await user.click(dropdown);
    await user.click(await screen.findByRole("option", { name: "Ibuprofen" }));

    expect(screen.getByText("tablets")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(mutate).toHaveBeenCalledWith({
      id: 1,
      name: "Panadol",
      activeIngredientId: 2,
      remarks: "test",
    });
  });

  it("displays the brand details in the deletion confirmation modal", async () => {
    const user = userEvent.setup();

    render(<MedicationBrandsBasePage />);

    await user.click(inTable().getByRole("button", { name: "Delete" }));

    const dialog = await screen.findByRole("alertdialog");

    expect(
      within(dialog).getByRole("heading", { name: "Confirm Deletion?" }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Panadol")).toBeInTheDocument();
    expect(within(dialog).getByText("Paracetamol")).toBeInTheDocument();
    expect(within(dialog).getByText("mg")).toBeInTheDocument();
    expect(within(dialog).getByText("test")).toBeInTheDocument();
  });

  it("closes the deletion modal from the footer Cancel or with Escape", async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();

    mockTrpc.medicationBrandRouter.delete.useMutation.mockReturnValue({
      mutate,
    });

    render(<MedicationBrandsBasePage />);

    await user.click(inTable().getByRole("button", { name: "Delete" }));

    let dialog = await screen.findByRole("alertdialog");

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

    await user.click(inTable().getByRole("button", { name: "Delete" }));

    dialog = await screen.findByRole("alertdialog");

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });

  it("shows a dependency error toast and keeps the deletion modal open", async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();

    mockTrpc.medicationBrandRouter.delete.useMutation.mockImplementation(
      ({ onError }: { onError: () => void }) => ({
        mutate: mutate.mockImplementation(() => onError()),
      }),
    );

    render(
      <>
        <MedicationBrandsBasePage />
        <Toaster />
      </>,
    );

    await user.click(inTable().getByRole("button", { name: "Delete" }));

    const dialog = await screen.findByRole("alertdialog");

    await user.click(
      within(dialog).getByRole("button", { name: "Delete Brand" }),
    );

    expect(mutate).toHaveBeenCalledWith({ id: 1 });
    // The open dialog aria-hides the page's toaster, hence `hidden`.
    expect(
      await screen.findByRole("status", { hidden: true }),
    ).toHaveTextContent(
      "Error! Check that there are no stock records that depend on this brand.",
    );
    // Stays open on error so the user sees what failed; Cancel closes it.
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(invalidate).not.toHaveBeenCalled();
  });

  it("displays a success toast and refreshes the list after deletion", async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();

    mockTrpc.medicationBrandRouter.delete.useMutation.mockImplementation(
      ({ onSuccess }: { onSuccess: () => void }) => ({
        mutate: mutate.mockImplementation(() => onSuccess()),
      }),
    );

    render(
      <>
        <MedicationBrandsBasePage />
        <Toaster />
      </>,
    );

    await user.click(inTable().getByRole("button", { name: "Delete" }));

    const dialog = await screen.findByRole("alertdialog");

    await user.click(
      within(dialog).getByRole("button", { name: "Delete Brand" }),
    );

    expect(mutate).toHaveBeenCalledWith({ id: 1 });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Successfully deleted.",
    );
    expect(invalidate).toHaveBeenCalledOnce();
  });

  it("opens the add brand modal", async () => {
    const user = userEvent.setup();

    render(<MedicationBrandsBasePage />);

    await user.click(screen.getByRole("button", { name: "Add Brand" }));

    const dialog = await screen.findByRole("dialog");

    expect(
      within(dialog).getByRole("heading", { name: "Add New Brand" }),
    ).toBeInTheDocument();
    expect(dialog.querySelector('input[name="name"]')).toBeInTheDocument();
    expect(
      dialog.querySelector('textarea[name="remarks"]'),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("combobox", { name: /Active Ingredient/ }),
    ).toBeInTheDocument();
  });

  it("requires an active ingredient before creating a brand", async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();

    mockTrpc.medicationBrandRouter.create.useMutation.mockReturnValue({
      mutate,
    });

    render(<MedicationBrandsBasePage />);

    await user.click(screen.getByRole("button", { name: "Add Brand" }));

    const dialog = await screen.findByRole("dialog");
    const nameInput =
      dialog.querySelector<HTMLInputElement>('input[name="name"]')!;

    await user.type(nameInput, "New Brand");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(
      await within(dialog).findByText("Missing Active Ingredient!"),
    ).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });

  it("closes the add brand modal using Cancel or Close", async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();

    mockTrpc.medicationBrandRouter.create.useMutation.mockReturnValue({
      mutate,
    });

    render(<MedicationBrandsBasePage />);

    await user.click(screen.getByRole("button", { name: "Add Brand" }));

    let dialog = await screen.findByRole("dialog");

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add Brand" }));

    dialog = await screen.findByRole("dialog");

    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });

  it("creates a brand, closes the modal, and refreshes the list", async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();

    mockTrpc.medicationBrandRouter.create.useMutation.mockImplementation(
      ({ onSuccess }: { onSuccess: () => void }) => ({
        mutate: mutate.mockImplementation(() => onSuccess()),
      }),
    );

    render(
      <>
        <MedicationBrandsBasePage />
        <Toaster />
      </>,
    );

    await user.click(screen.getByRole("button", { name: "Add Brand" }));

    const dialog = await screen.findByRole("dialog");
    const nameInput =
      dialog.querySelector<HTMLInputElement>('input[name="name"]')!;
    const remarksInput = dialog.querySelector<HTMLTextAreaElement>(
      'textarea[name="remarks"]',
    )!;

    await user.type(nameInput, "New Brand");
    await user.type(remarksInput, "New remarks");

    await user.click(
      within(dialog).getByRole("combobox", { name: /Active Ingredient/ }),
    );
    await user.click(
      await screen.findByRole("option", { name: "Paracetamol" }),
    );
    await user.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(mutate).toHaveBeenCalledWith({
      name: "New Brand",
      activeIngredientId: 1,
      remarks: "New remarks",
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Successfully created!",
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(invalidate).toHaveBeenCalledOnce();
  });
});
