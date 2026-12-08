import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import OrdersPage from "@/pages/orders";
import {
  assertBreadcrumbs,
  assertLoadingSpinner,
} from "@/__tests__/utils/helper-functions";
import { renderWithTrpc } from "@/__tests__/utils/trpc-harness";

const MOCK_VISITS = [
  {
    visitId: 7,
    visitDate: new Date("2026-10-07T23:19:00"),
    patientId: 1,
    patientName: "Alice Tan",
    patientImageUrl: "https://img/p/alice",
    villageCode: "TT",
    villageColorHex: "#27AE60",
    diagnoses: [
      { id: 1, category: "Musculoskeletal", details: "Back pain" },
      { id: 2, category: null, details: "Cough" },
    ],
    orders: [
      {
        id: 31,
        quantity: 10,
        dosageInstructions: "1 tab daily",
        activeIngredientName: "Paracetamol 500mg",
        unitOfMeasurement: "tablets",
        items: [
          {
            stockId: 101,
            brandName: "Panadol",
            expiry: new Date("2027-03-31T00:00:00Z"),
            location: "Shelf A",
            quantity: 4,
          },
          {
            stockId: 102,
            brandName: "Panadol",
            expiry: new Date("2027-12-31T00:00:00Z"),
            location: "Shelf B",
            quantity: 6,
          },
        ],
      },
      {
        id: 32,
        quantity: 3,
        dosageInstructions: "As needed",
        activeIngredientName: null,
        unitOfMeasurement: null,
        items: [],
      },
    ],
  },
  // A different patient seen between Alice's two visits, with no diagnoses.
  {
    visitId: 8,
    visitDate: new Date("2026-10-10T10:00:00"),
    patientId: 2,
    patientName: "Bob Lim",
    patientImageUrl: null,
    villageCode: "TT",
    villageColorHex: "#27AE60",
    diagnoses: [],
    orders: [
      {
        id: 34,
        quantity: 5,
        dosageInstructions: "1 tab after meals",
        activeIngredientName: "Ibuprofen 200mg",
        unitOfMeasurement: "tablets",
        items: [
          {
            stockId: 104,
            brandName: "Nurofen",
            expiry: new Date("2027-09-30T00:00:00Z"),
            location: "Shelf D",
            quantity: 5,
          },
        ],
      },
    ],
  },
  // Alice's second visit: its own diagnosis and order, on a later date.
  {
    visitId: 9,
    visitDate: new Date("2026-10-14T09:30:00"),
    patientId: 1,
    patientName: "Alice Tan",
    patientImageUrl: "https://img/p/alice",
    villageCode: "TT",
    villageColorHex: "#27AE60",
    diagnoses: [{ id: 3, category: "Respiratory", details: "Sore throat" }],
    orders: [
      {
        id: 33,
        quantity: 21,
        dosageInstructions: "1 cap three times daily",
        activeIngredientName: "Amoxicillin 500mg",
        unitOfMeasurement: "capsules",
        items: [
          {
            stockId: 103,
            brandName: "Amoxil",
            expiry: new Date("2027-06-30T00:00:00Z"),
            location: "Shelf C",
            quantity: 21,
          },
        ],
      },
    ],
  },
];

type ResolveInput = { orderId: number; status: "APPROVED" | "CANCELLED" };
let resolved: ResolveInput[] = [];

/**
 * Renders the orders page against a recording tRPC link. `list` may be data,
 * a function (throw to fail, return a pending promise to stay loading), and
 * `resolve` answers the resolve mutation.
 */
function renderOrders({
  list = MOCK_VISITS,
  resolve = () => ({ ok: true }),
}: {
  list?: unknown | (() => unknown);
  resolve?: (input: unknown) => unknown;
} = {}) {
  return renderWithTrpc(<OrdersPage />, {
    handlers: (path, input) => {
      if (path === "ordersRouter.listPending") {
        return typeof list === "function" ? list() : list;
      }
      if (path === "ordersRouter.resolve") {
        resolved.push(input as ResolveInput);
        return resolve(input);
      }
      throw new Error(`Unexpected tRPC path: ${path}`);
    },
  });
}

function getBodyRows() {
  const table = screen.getByRole("table");
  return within(table).getAllByRole("row").slice(1);
}

/** Asserts one reserved stock item lists its expiry, location and quantity together. */
function expectStockItem(
  row: ReturnType<typeof within>,
  item: { expiry: string; location: string; quantity: string },
) {
  const stockItem = row.getByText(`Expiry: ${item.expiry}`).closest("li");
  expect(stockItem).not.toBeNull();
  const fields = within(stockItem!);
  expect(fields.getByText(`Location: ${item.location}`)).toBeInTheDocument();
  expect(fields.getByText(`Quantity: ${item.quantity}`)).toBeInTheDocument();
}

beforeEach(() => {
  resolved = [];
});

describe("OrdersPage", () => {
  it("renders the title and breadcrumbs", () => {
    renderOrders();
    expect(screen.getByRole("heading", { name: "Orders" })).toBeInTheDocument();
    assertBreadcrumbs(["Home", "Orders"]);
  });

  it("shows a loading spinner while orders load", () => {
    renderOrders({ list: () => new Promise(() => {}) });
    assertLoadingSpinner("Loading orders…");
  });

  it("shows an error message when loading fails", async () => {
    renderOrders({
      list: () => {
        throw new Error("Test query failed");
      },
    });
    expect(
      await screen.findByText("An error has occurred!"),
    ).toBeInTheDocument();
  });

  it("shows an empty state when nothing is pending", async () => {
    renderOrders({ list: [] });
    expect(
      await screen.findByText(
        "No pending orders. Orders placed during consults will appear here.",
      ),
    ).toBeInTheDocument();
  });

  it("shows a visit's patient, diagnoses and prescriptions in one row", async () => {
    // Given - Alice's first visit has two diagnoses and two pending orders
    renderOrders();
    await screen.findByRole("table");

    // Then - its row holds all of it
    const row = within(getBodyRows()[0]);

    expect(row.getByText("TT0001")).toBeInTheDocument();
    expect(row.getByText("Alice Tan (0001)")).toBeInTheDocument();

    expect(row.getByText("Diagnosis 1")).toBeInTheDocument();
    expect(row.getByText("Category: Musculoskeletal")).toBeInTheDocument();
    expect(row.getByText("Back pain")).toBeInTheDocument();
    expect(row.getByText("Diagnosis 2")).toBeInTheDocument();
    expect(row.getByText("Cough")).toBeInTheDocument();

    // Brands are deduplicated; each reserved stock lists its expiry, location and qty
    expect(row.getByText("Paracetamol 500mg (Panadol)")).toBeInTheDocument();
    expectStockItem(row, {
      expiry: "31/03/2027",
      location: "Shelf A",
      quantity: "4 tablets",
    });
    expectStockItem(row, {
      expiry: "31/12/2027",
      location: "Shelf B",
      quantity: "6 tablets",
    });
    expect(row.getByText("1 tab daily")).toBeInTheDocument();

    // An order with no reserved stock still shows, flagged as such
    expect(row.getByText("Unknown medication")).toBeInTheDocument();
    expect(row.getByText("No stock reserved - 3")).toBeInTheDocument();
  });

  it("approves an order with the tick button", async () => {
    renderOrders();
    await screen.findByRole("table");
    fireEvent.click(
      screen.getByRole("button", { name: "Approve Paracetamol 500mg" }),
    );
    await waitFor(() =>
      expect(resolved).toContainEqual({ orderId: 31, status: "APPROVED" }),
    );
  });

  describe("rejecting an order", () => {
    async function openRejectModal(
      options?: Parameters<typeof renderOrders>[0],
    ) {
      renderOrders(options);
      await screen.findByRole("table");
      fireEvent.click(
        screen.getByRole("button", { name: "Reject Paracetamol 500mg" }),
      );
      return within(await screen.findByRole("dialog"));
    }

    it("asks for confirmation instead of rejecting straight away", async () => {
      const dialog = await openRejectModal();

      expect(
        dialog.getByRole("heading", { name: "Confirm Rejection?" }),
      ).toBeInTheDocument();
      expect(dialog.getByText("Paracetamol 500mg")).toBeInTheDocument();
      expect(dialog.getByText("10 tablets")).toBeInTheDocument();
      expect(dialog.getByText("1 tab daily")).toBeInTheDocument();
      expect(resolved).toEqual([]);
    });

    it("cancels the order once confirmed", async () => {
      const dialog = await openRejectModal();
      fireEvent.click(dialog.getByRole("button", { name: "Confirm" }));
      await waitFor(() =>
        expect(resolved).toContainEqual({ orderId: 31, status: "CANCELLED" }),
      );
    });

    it("leaves the order alone when the modal is cancelled", async () => {
      const dialog = await openRejectModal();
      fireEvent.click(dialog.getByRole("button", { name: "Cancel" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(resolved).toEqual([]);
    });

    it("disables the confirm button while the rejection is saving", async () => {
      const dialog = await openRejectModal({
        resolve: () => new Promise(() => {}),
      });
      fireEvent.click(dialog.getByRole("button", { name: "Confirm" }));

      expect(
        await dialog.findByRole("button", { name: "Rejecting..." }),
      ).toBeDisabled();
    });
  });

  it("disables the buttons while an order is being resolved", async () => {
    renderOrders({ resolve: () => new Promise(() => {}) });
    await screen.findByRole("table");
    fireEvent.click(
      screen.getByRole("button", { name: "Approve Paracetamol 500mg" }),
    );

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Approve Paracetamol 500mg" }),
      ).toBeDisabled(),
    );
    expect(
      screen.getByRole("button", { name: "Reject Paracetamol 500mg" }),
    ).toBeDisabled();
  });

  describe("grouping by patient and visit date", () => {
    it("shows one row per visit, oldest visit first", async () => {
      renderOrders();
      await screen.findByRole("table");

      const rows = getBodyRows();
      expect(rows).toHaveLength(3);

      expect(within(rows[0]).getByText("Alice Tan (0001)")).toBeInTheDocument();
      expect(within(rows[0]).getByText(/7 October 2026/)).toBeInTheDocument();

      expect(within(rows[1]).getByText("Bob Lim (0002)")).toBeInTheDocument();
      expect(within(rows[1]).getByText(/10 October 2026/)).toBeInTheDocument();

      expect(within(rows[2]).getByText("Alice Tan (0001)")).toBeInTheDocument();
      expect(within(rows[2]).getByText(/14 October 2026/)).toBeInTheDocument();
    });

    it("gives a patient with several visits a separate row for each visit date", async () => {
      renderOrders();
      await screen.findByRole("table");

      const aliceRows = getBodyRows().filter((row) =>
        within(row).queryByText("Alice Tan (0001)"),
      );
      expect(aliceRows).toHaveLength(2);
      for (const row of aliceRows) {
        expect(within(row).getByText("TT0001")).toBeInTheDocument();
      }
      expect(
        within(aliceRows[0]).getByText(/7 October 2026/),
      ).toBeInTheDocument();
      expect(
        within(aliceRows[1]).getByText(/14 October 2026/),
      ).toBeInTheDocument();
    });

    it("shows only the diagnoses and orders made during that visit", async () => {
      renderOrders();
      await screen.findByRole("table");
      const [firstVisit, , secondVisit] = getBodyRows().map((row) =>
        within(row),
      );

      // First visit: its own diagnoses and orders, none from the later visit
      expect(firstVisit.getByText("Back pain")).toBeInTheDocument();
      expect(
        firstVisit.getByText("Paracetamol 500mg (Panadol)"),
      ).toBeInTheDocument();
      expect(firstVisit.queryByText("Sore throat")).not.toBeInTheDocument();
      expect(
        firstVisit.queryByText("Amoxicillin 500mg (Amoxil)"),
      ).not.toBeInTheDocument();

      // Second visit: only what was made on 14 October
      expect(
        secondVisit.getByText("Category: Respiratory"),
      ).toBeInTheDocument();
      expect(secondVisit.getByText("Sore throat")).toBeInTheDocument();
      expect(
        secondVisit.getByText("Amoxicillin 500mg (Amoxil)"),
      ).toBeInTheDocument();
      expectStockItem(secondVisit, {
        expiry: "30/06/2027",
        location: "Shelf C",
        quantity: "21 capsules",
      });
      expect(
        secondVisit.getByText("1 cap three times daily"),
      ).toBeInTheDocument();
      expect(secondVisit.queryByText("Back pain")).not.toBeInTheDocument();
      expect(secondVisit.queryByText("Cough")).not.toBeInTheDocument();
      expect(
        secondVisit.queryByText("Paracetamol 500mg (Panadol)"),
      ).not.toBeInTheDocument();
      expect(
        secondVisit.queryByText("Unknown medication"),
      ).not.toBeInTheDocument();
    });

    it("numbers diagnoses from 1 within each visit", async () => {
      renderOrders();
      await screen.findByRole("table");
      const secondVisit = within(getBodyRows()[2]);

      expect(secondVisit.getByText("Diagnosis 1")).toBeInTheDocument();
      expect(secondVisit.queryByText("Diagnosis 2")).not.toBeInTheDocument();
      expect(secondVisit.queryByText("Diagnosis 3")).not.toBeInTheDocument();
    });

    it("shows a placeholder for a visit with no diagnoses", async () => {
      renderOrders();
      await screen.findByRole("table");
      const bobVisit = within(getBodyRows()[1]);

      expect(bobVisit.getByText("No diagnoses recorded")).toBeInTheDocument();
      expect(
        bobVisit.getByText("Ibuprofen 200mg (Nurofen)"),
      ).toBeInTheDocument();
    });

    it("resolves the order from the visit whose button was pressed", async () => {
      renderOrders();
      await screen.findByRole("table");
      const secondVisit = within(getBodyRows()[2]);

      fireEvent.click(
        secondVisit.getByRole("button", { name: "Approve Amoxicillin 500mg" }),
      );
      await waitFor(() =>
        expect(resolved).toContainEqual({ orderId: 33, status: "APPROVED" }),
      );

      fireEvent.click(
        secondVisit.getByRole("button", { name: "Reject Amoxicillin 500mg" }),
      );
      fireEvent.click(
        within(await screen.findByRole("dialog")).getByRole("button", {
          name: "Confirm",
        }),
      );
      await waitFor(() =>
        expect(resolved).toContainEqual({ orderId: 33, status: "CANCELLED" }),
      );
    });
  });
});
