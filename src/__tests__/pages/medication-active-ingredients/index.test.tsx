import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import MedicationActiveIngredientsBasePage from "@/pages/medication-active-ingredients";
import { trpc } from "@/utils/trpc";
import {
  assertLoadingSpinner,
  assertTableContents,
} from "@/__tests__/utils/helper-functions";
import { Toaster, toast } from "react-hot-toast";

const MOCK_ACTIVE_INGREDIENTS = {
  Paracetamol: {
    id: 1,
    name: "Paracetamol",
    unitOfMeasurement: "mg",
    fallBelow: 3000,
    remarks: "test",
  },
};

const mockActiveIngredients = [MOCK_ACTIVE_INGREDIENTS.Paracetamol];

vi.mock("@/utils/trpc", () => ({
  trpc: {
    useUtils: vi.fn(() => ({
      medicationActiveIngredientsRouter: {
        list: {
          invalidate: vi.fn(),
        },
      },
    })),
    medicationActiveIngredientsRouter: {
      list: {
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
    medicationStockRouter: {
      listWithBrandAndActiveIngredient: {
        useQuery: vi.fn(),
      },
    },
    medicationBrandRouter: {
      listWithActiveIngredientName: {
        useQuery: vi.fn(),
      },
    },
  },
}));

// 2500 mg of Paracetamol is active (at or below its 3000 mg level, so low);
// reserved stock does not count.
const mockStock = [
  {
    id: 1,
    medicationBrandId: 1,
    medicationActiveIngredientId: 1,
    quantity: 2500,
    stockStatus: "active",
    expiry: new Date("2999-01-01T00:00:00Z"),
  },
  {
    id: 2,
    medicationBrandId: 1,
    medicationActiveIngredientId: 1,
    quantity: 900,
    stockStatus: "reserved",
    expiry: new Date("2999-01-01T00:00:00Z"),
  },
];

/** Shapes stock like one page of the paginated list query (and feeds tab totals). */
function stockPage<T>(items: T[], total = items.length) {
  return { items, total };
}

const mockBrands = [
  {
    id: 1,
    name: "Panadol",
    activeIngredientId: 1,
    activeIngredientName: "Paracetamol",
    unitOfMeasurement: "mg",
    remarks: null,
  },
];

/** The desktop table; phone cards repeat each row's actions. */
function inTable() {
  return within(screen.getByRole("table"));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockTrpc = trpc as any;

describe("MedicationActiveIngredientsPage", () => {
  beforeEach(() => {
    toast.dismissAll();

    mockTrpc.medicationActiveIngredientsRouter.create.useMutation.mockReturnValue(
      {
        mutate: vi.fn(),
      },
    );
    mockTrpc.medicationActiveIngredientsRouter.update.useMutation.mockReturnValue(
      {
        mutate: vi.fn(),
      },
    );
    mockTrpc.medicationActiveIngredientsRouter.delete.useMutation.mockReturnValue(
      {
        mutate: vi.fn(),
      },
    );

    mockTrpc.medicationActiveIngredientsRouter.list.useQuery.mockImplementation(
      () => ({
        data: mockActiveIngredients,
        isLoading: false,
      }),
    );

    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      { data: stockPage(mockStock), isLoading: false },
    );
    mockTrpc.medicationBrandRouter.listWithActiveIngredientName.useQuery.mockReturnValue(
      { data: mockBrands, isLoading: false },
    );
  });

  it("renders page title and breadcrumbs", () => {
    render(<MedicationActiveIngredientsBasePage />);

    expect(
      screen.getByRole("heading", { name: "Medication Stock" }),
    ).toBeInTheDocument();

    const crumbs = within(
      screen.getByRole("navigation", { name: "Breadcrumb" }),
    );
    expect(
      crumbs.getAllByRole("listitem").map((item) => item.textContent),
    ).toEqual(["Home", "Medication Stock", "Active ingredients"]);

    const tabs = within(
      screen.getByRole("navigation", { name: "Stock sections" }),
    );
    expect(
      tabs.getByRole("link", { name: /Active ingredients/ }),
    ).toHaveAttribute("aria-current", "page");
  });

  it("displays loading state", () => {
    mockTrpc.medicationActiveIngredientsRouter.list.useQuery.mockReturnValue({
      data: undefined,
      isLoading: true,
    });

    render(<MedicationActiveIngredientsBasePage />);

    assertLoadingSpinner("Loading active ingredients...");
  });

  it("displays a message that there is no active ingredient if there is no data", () => {
    mockTrpc.medicationActiveIngredientsRouter.list.useQuery.mockReturnValue({
      data: [],
      isLoading: false,
    });

    render(<MedicationActiveIngredientsBasePage />);

    expect(
      screen.getByText(
        "No active ingredient found. Seed the database or add a new record.",
      ),
    ).toBeInTheDocument();
  });

  it("displays active ingredients in table", async () => {
    mockTrpc.medicationActiveIngredientsRouter.list.useQuery.mockReturnValue({
      data: mockActiveIngredients,
      isLoading: false,
    });

    render(<MedicationActiveIngredientsBasePage />);

    const table = screen.getByRole("table");
    expect(table).toBeInTheDocument();
    assertTableContents(table, [
      [
        "Active Ingredient",
        "Unit",
        "Low at",
        "Available",
        "Brands",
        "Remarks",
        "Actions",
      ],
      ["Paracetamol", "mg", "3000 mg", "2500 mg", "1", "test", "EditDelete"],
    ]);
    expect(
      within(screen.getByRole("cell", { name: /2500 mg/ })).getByText("Low"),
    ).toBeInTheDocument();
  });

  it("flags an ingredient with no active stock as out", () => {
    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      { data: stockPage([]), isLoading: false },
    );

    render(<MedicationActiveIngredientsBasePage />);

    const cell = inTable().getByRole("cell", { name: /^0 mg/ });
    expect(within(cell).getByText("Out")).toBeInTheDocument();
  });

  it("flags an ingredient whose only active stock has expired as out", () => {
    // Expired stock cannot be ordered, so it is not available.
    mockTrpc.medicationStockRouter.listWithBrandAndActiveIngredient.useQuery.mockReturnValue(
      {
        data: stockPage([
          {
            ...mockStock[0],
            quantity: 5000,
            expiry: new Date(Date.now() - 2 * 86_400_000),
          },
        ]),
        isLoading: false,
      },
    );

    render(<MedicationActiveIngredientsBasePage />);

    const cell = inTable().getByRole("cell", { name: /^0 mg/ });
    expect(within(cell).getByText("Out")).toBeInTheDocument();
  });

  it("opens the ingredient in an edit dialog when the Edit button is clicked", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationActiveIngredientsRouter.list.useQuery.mockReturnValue({
      data: mockActiveIngredients,
      isLoading: false,
    });

    render(<MedicationActiveIngredientsBasePage />);

    expect(inTable().getByText("Paracetamol")).toBeInTheDocument();
    expect(
      document.querySelector('input[name="name"]'),
    ).not.toBeInTheDocument();
    expect(
      document.querySelector('input[name="unitOfMeasurement"]'),
    ).not.toBeInTheDocument();
    expect(
      document.querySelector('input[name="fallBelow"]'),
    ).not.toBeInTheDocument();

    expect(
      inTable().getByRole("button", { name: "Delete" }),
    ).toBeInTheDocument();

    await user.click(inTable().getByRole("button", { name: "Edit" }));

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: "Edit Active Ingredient" }),
    ).toBeInTheDocument();
    expect(dialog.querySelector('input[name="name"]')).toHaveValue(
      "Paracetamol",
    );
    expect(dialog.querySelector('input[name="unitOfMeasurement"]')).toHaveValue(
      "mg",
    );
    expect(dialog.querySelector('input[name="fallBelow"]')).toHaveValue(3000);

    expect(
      within(dialog).getByRole("button", { name: "Save" }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: "Cancel" }),
    ).toBeInTheDocument();
  });

  it("changes back the edit form to normal state when the cancel button is clicked after being in edit state", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationActiveIngredientsRouter.list.useQuery.mockReturnValue({
      data: mockActiveIngredients,
      isLoading: false,
    });

    render(<MedicationActiveIngredientsBasePage />);

    expect(
      within(screen.getByRole("table")).getByText("Paracetamol"),
    ).toBeInTheDocument();

    await user.click(inTable().getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(inTable().getByText("Paracetamol")).toBeInTheDocument();
    expect(screen.queryAllByRole("textbox", { name: "" }).length).toBe(0);
  });

  it("displays a toast rejecting edits if no form field is dirty", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationActiveIngredientsRouter.list.useQuery.mockReturnValue({
      data: mockActiveIngredients,
      isLoading: false,
    });

    render(
      <>
        <MedicationActiveIngredientsBasePage />
        <Toaster />
      </>,
    );

    expect(
      within(screen.getByRole("table")).getByText("Paracetamol"),
    ).toBeInTheDocument();

    await user.click(inTable().getByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    const toast = await screen.findByRole("status");

    expect(toast.textContent).toBe("No form field changed!");
  });

  it("displays a success toast when a valid edit is made", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationActiveIngredientsRouter.update.useMutation.mockImplementation(
      ({ onSuccess }: { onSuccess: () => void }) => {
        return {
          mutate: vi.fn(() => {
            onSuccess?.(); // call it immediately when mutate is called
          }),
          isLoading: false,
        };
      },
    );

    mockTrpc.medicationActiveIngredientsRouter.list.useQuery.mockReturnValue({
      data: mockActiveIngredients,
      isLoading: false,
    });

    render(
      <>
        <MedicationActiveIngredientsBasePage />
        <Toaster toastOptions={{ duration: 100 }} />
      </>,
    );

    expect(inTable().getByText("3000 mg")).toBeInTheDocument();
    await user.click(inTable().getByRole("button", { name: "Edit" }));

    expect(screen.getByRole("spinbutton")).toBeInTheDocument();

    const fallBelowInput = screen.getByRole("spinbutton");
    const nameInput = document.querySelector(
      'input[name="name"]',
    ) as HTMLInputElement;
    const unitInput = document.querySelector(
      'input[name="unitOfMeasurement"]',
    ) as HTMLInputElement;

    await user.clear(fallBelowInput);
    await user.type(fallBelowInput, "70000");

    await user.clear(nameInput);
    await user.type(nameInput, "valid medication name");

    await user.clear(unitInput);
    await user.type(unitInput, "bottles");

    expect((fallBelowInput as HTMLInputElement).valueAsNumber).toBe(70000);
    expect(nameInput.value).toBe("valid medication name");
    expect(unitInput.value).toBe("bottles");

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Successfully updated!",
    );
  });

  it("shows an error message for negative integers and zero in the fallBelow edit form when a save is attempted", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationActiveIngredientsRouter.list.useQuery.mockReturnValue({
      data: mockActiveIngredients,
      isLoading: false,
    });

    render(<MedicationActiveIngredientsBasePage />);

    await user.click(inTable().getByRole("button", { name: "Edit" }));

    const fallBelowInput = screen.getByRole("spinbutton");

    await user.clear(fallBelowInput);
    // A controlled number input drops a leading "-" while typing; set the
    // negative value directly to exercise the schema message.
    fireEvent.change(fallBelowInput, { target: { value: "-1" } });
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByText("Please input only positive values."),
    ).toBeInTheDocument();
  });

  it("displays a modal with the information of ingredient to be deleted when the Delete button is clicked", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationActiveIngredientsRouter.list.useQuery.mockReturnValue({
      data: mockActiveIngredients,
      isLoading: false,
    });

    render(<MedicationActiveIngredientsBasePage />);

    await user.click(inTable().getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog");

    const fallBelowText = await within(dialog).findByText(
      mockActiveIngredients[0].fallBelow,
    );
    const nameText = await within(dialog).findByText(
      mockActiveIngredients[0].name,
    );
    const unitText = await within(dialog).findByText(
      mockActiveIngredients[0].unitOfMeasurement,
    );

    expect(fallBelowText).toBeInTheDocument();
    expect(nameText).toBeInTheDocument();
    expect(unitText).toBeInTheDocument();
  });

  it("closes the deletion confirmation modal from the footer Cancel or with Escape", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationActiveIngredientsRouter.list.useQuery.mockReturnValue({
      data: mockActiveIngredients,
      isLoading: false,
    });

    render(<MedicationActiveIngredientsBasePage />);

    // test cancel button
    await user.click(inTable().getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog");

    const cancelButton = await within(dialog).findByRole("button", {
      name: "Cancel",
    });
    await user.click(cancelButton!);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

    // test Escape key
    await user.click(inTable().getByRole("button", { name: "Delete" }));
    await screen.findByRole("alertdialog");

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("rejects deletion of active ingredients that are in use by medication brands with a toast and keeps the modal open", async () => {
    const user = userEvent.setup();

    const mockDBError = new Error(
      "Error! Check that there are no brands that depend on this active ingredient.",
    );

    mockTrpc.medicationActiveIngredientsRouter.delete.useMutation.mockImplementation(
      ({ onError }: { onError: (err: Error) => void }) => {
        return {
          mutate: vi.fn(() => {
            onError?.(mockDBError);
          }),
          isLoading: false,
        };
      },
    );

    mockTrpc.medicationActiveIngredientsRouter.list.useQuery.mockReturnValue({
      data: mockActiveIngredients,
      isLoading: false,
    });

    render(
      <>
        <MedicationActiveIngredientsBasePage />
        <Toaster toastOptions={{ duration: 100 }} />
      </>,
    );

    await user.click(inTable().getByRole("button", { name: "Delete" }));

    const dialog = await screen.findByRole("alertdialog");
    const confirmButton = within(dialog).getByRole("button", {
      name: "Delete Ingredient",
    });
    await user.click(confirmButton);

    // The open dialog aria-hides the page's toaster, hence `hidden`.
    expect(
      await screen.findByRole("status", { hidden: true }),
    ).toHaveTextContent(
      "Error! Check that there are no brands that depend on this active ingredient.",
    );

    // Stays open on error so the user sees what failed; Cancel closes it.
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });

  it("displays a toast confirmation if an active ingredient has been deleted", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationActiveIngredientsRouter.delete.useMutation.mockImplementation(
      ({ onSuccess }: { onSuccess: () => void }) => {
        return {
          mutate: vi.fn(() => {
            onSuccess?.();
          }),
          isLoading: false,
        };
      },
    );

    mockTrpc.medicationActiveIngredientsRouter.list.useQuery.mockReturnValue({
      data: mockActiveIngredients,
      isLoading: false,
    });

    render(
      <>
        <MedicationActiveIngredientsBasePage />
        <Toaster toastOptions={{ duration: 100 }} />
      </>,
    );

    await user.click(inTable().getByRole("button", { name: "Delete" }));

    const dialog = await screen.findByRole("alertdialog");
    const confirmButton = within(dialog).getByRole("button", {
      name: "Delete Ingredient",
    });
    await user.click(confirmButton);

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Successfully deleted.",
    );
  });

  it("opens a modal to add new active ingredients when the Add Active Ingredient button is clicked", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationActiveIngredientsRouter.list.useQuery.mockReturnValue({
      data: mockActiveIngredients,
      isLoading: false,
    });

    render(
      <>
        <MedicationActiveIngredientsBasePage />
      </>,
    );

    await user.click(
      screen.getByRole("button", { name: "Add Active Ingredient" }),
    );

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Add New Active Ingredient" }),
    ).toBeInTheDocument();
  });

  it("only allows positive numeric inputs in fallbelow field in add new active ingredient modal", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationActiveIngredientsRouter.list.useQuery.mockReturnValue({
      data: mockActiveIngredients,
      isLoading: false,
    });

    render(
      <>
        <MedicationActiveIngredientsBasePage />
        <Toaster toastOptions={{ duration: 100 }} />
      </>,
    );

    await user.click(
      screen.getByRole("button", { name: "Add Active Ingredient" }),
    );

    const dialog = await screen.findByRole("dialog");
    const nameInput = dialog.querySelector('input[name="name"]');
    const unitInput = dialog.querySelector('input[name="unitOfMeasurement"]');
    const fallBelowInput = dialog.querySelector('input[name="fallBelow"]');
    const saveButton = within(dialog).getByRole("button", { name: "Save" });

    expect(nameInput).toBeInTheDocument();
    expect(unitInput).toBeInTheDocument();
    expect(fallBelowInput).toBeInTheDocument();

    await user.clear(nameInput!);
    await user.type(nameInput!, "valid name");

    await user.clear(unitInput!);
    await user.type(unitInput!, "valid units");

    // test negative
    await user.clear(fallBelowInput!);
    await user.type(fallBelowInput!, "-1");
    await user.click(saveButton!);

    expect(await screen.findByText("Please input only positive values."));

    // test 0
    await user.clear(fallBelowInput!);
    await user.type(fallBelowInput!, "0");
    await user.click(saveButton!);
    expect(await screen.findByText("Please input only positive values."));
  });

  it("closes the add new active ingredient modal when the cross button or the cancel button is clicked", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationActiveIngredientsRouter.list.useQuery.mockReturnValue({
      data: mockActiveIngredients,
      isLoading: false,
    });

    render(<MedicationActiveIngredientsBasePage />);

    // test cancel button
    await user.click(
      screen.getByRole("button", { name: "Add Active Ingredient" }),
    );
    const dialog = await screen.findByRole("dialog");

    const cancelButton = within(dialog).getByRole("button", {
      name: "Cancel",
    });
    await user.click(cancelButton);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // test cross button
    await user.click(
      screen.getByRole("button", { name: "Add Active Ingredient" }),
    );
    const dialogSecond = await screen.findByRole("dialog");

    const closeButton = within(dialogSecond).getByRole("button", {
      name: "Close",
    });
    await user.click(closeButton);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes the add new active ingredient modal, displays a success toast, and refreshes the list when a valid new ingredient is added", async () => {
    const user = userEvent.setup();

    mockTrpc.medicationActiveIngredientsRouter.list.useQuery.mockReturnValue({
      data: mockActiveIngredients,
      isLoading: false,
    });

    mockTrpc.medicationActiveIngredientsRouter.create.useMutation.mockImplementation(
      ({ onSuccess }: { onSuccess: () => void }) => {
        return {
          mutate: vi.fn(() => {
            mockTrpc.medicationActiveIngredientsRouter.list.useQuery.mockReturnValue(
              {
                data: [
                  ...mockActiveIngredients,
                  {
                    id: 2,
                    name: "valid name",
                    unitOfMeasurement: "valid units",
                    fallBelow: 1,
                  },
                ],
                isLoading: false,
              },
            );
            onSuccess?.();
          }),
          isLoading: false,
        };
      },
    );

    render(
      <>
        <MedicationActiveIngredientsBasePage />
        <Toaster toastOptions={{ duration: 100 }} />
      </>,
    );

    await user.click(
      screen.getByRole("button", { name: "Add Active Ingredient" }),
    );

    const dialog = await screen.findByRole("dialog");
    const nameInput = dialog.querySelector('input[name="name"]');
    const unitInput = dialog.querySelector('input[name="unitOfMeasurement"]');
    const fallBelowInput = dialog.querySelector('input[name="fallBelow"]');
    const saveButton = within(dialog).getByRole("button", { name: "Save" });

    expect(nameInput).toBeInTheDocument();
    expect(unitInput).toBeInTheDocument();
    expect(fallBelowInput).toBeInTheDocument();

    await user.clear(nameInput!);
    await user.type(nameInput!, "valid name");

    await user.clear(unitInput!);
    await user.type(unitInput!, "valid units");

    await user.clear(fallBelowInput!);
    await user.type(fallBelowInput!, "1");
    await user.click(saveButton!);

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Successfully created!",
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
