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
    drugAllergy: "Penicillin, sulfa",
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
    drugAllergy: "None",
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
    drugAllergy: "Penicillin, sulfa",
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

/** One panel per visit, in queue order. */
function getVisitPanels() {
  return screen.getAllByRole("region");
}

/** Asserts one reserved stock item lists its brand, location, expiry and quantity together. */
function expectStockItem(
  visit: ReturnType<typeof within>,
  item: { brand: string; expiry: string; location: string; quantity: string },
) {
  // One line per reserved stock: "Panadol · Shelf A · exp 31/03/2027  4 tablets"
  const line = visit.getByText(
    `${item.brand} · ${item.location} · exp ${item.expiry}`,
  );
  expect(line.closest("li")).toHaveTextContent(item.quantity);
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

  it("counts the orders and patients waiting", async () => {
    renderOrders();
    expect(
      await screen.findByText(
        "4 orders to dispense for 2 patients, oldest visit first",
      ),
    ).toBeInTheDocument();
  });

  it("links each visit's patient to their record", async () => {
    renderOrders();
    const [firstVisit] = await screen.findAllByRole("region");
    expect(
      within(firstVisit).getByRole("link", { name: "Alice Tan" }),
    ).toHaveAttribute("href", "/patient/1");
  });

  it("shows each patient's drug allergies before the orders", async () => {
    renderOrders();
    const allergyBands = await screen.findAllByRole("group", {
      name: "2 drug allergies",
    });
    // Alice has two visits in the queue; each panel carries the band.
    expect(allergyBands).toHaveLength(2);
    expect(allergyBands[0]).toHaveTextContent("Penicillin, sulfa");
    expect(screen.getByText("No known drug allergies")).toBeInTheDocument();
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

  it("shows a visit's patient, diagnoses and prescriptions in one panel", async () => {
    // Given - Alice's first visit has two diagnoses and two pending orders
    renderOrders();
    await screen.findAllByRole("region");

    // Then - its panel holds all of it
    const row = within(getVisitPanels()[0]);

    expect(row.getByText("TT0001")).toBeInTheDocument();
    expect(row.getByText("Alice Tan")).toBeInTheDocument();

    expect(row.getByText("Musculoskeletal:")).toBeInTheDocument();
    expect(row.getByText("Back pain")).toBeInTheDocument();
    expect(row.getByText("Cough")).toBeInTheDocument();

    // The order's quantity with its unit; each reserved stock lists its brand,
    // location, expiry and quantity
    expect(row.getByText("Paracetamol 500mg")).toBeInTheDocument();
    expect(row.getAllByText("10 tablets").length).toBeGreaterThan(0);
    expectStockItem(row, {
      brand: "Panadol",
      expiry: "31/03/2027",
      location: "Shelf A",
      quantity: "4 tablets",
    });
    expectStockItem(row, {
      brand: "Panadol",
      expiry: "31/12/2027",
      location: "Shelf B",
      quantity: "6 tablets",
    });
    expect(row.getByText("1 tab daily")).toBeInTheDocument();

    // An order with no reserved stock still shows, flagged as such
    expect(row.getByText("Unknown medication")).toBeInTheDocument();
    const unreserved = within(
      row.getByText("Unknown medication").closest("tr")!,
    );
    expect(unreserved.getByText("No stock reserved")).toBeInTheDocument();
    expect(unreserved.getAllByText("3").length).toBeGreaterThan(0);
  });

  it("dispenses an order with the Dispense button", async () => {
    renderOrders();
    await screen.findAllByRole("region");
    fireEvent.click(
      screen.getByRole("button", { name: "Dispense Paracetamol 500mg" }),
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
      await screen.findAllByRole("region");
      fireEvent.click(
        screen.getByRole("button", { name: "Reject Paracetamol 500mg" }),
      );
      return within(await screen.findByRole("alertdialog"));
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
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
      expect(resolved).toEqual([]);
    });

    it("keeps the confirmation open when the rejection fails", async () => {
      const dialog = await openRejectModal({
        resolve: () => {
          throw new Error("Order is busy");
        },
      });
      fireEvent.click(dialog.getByRole("button", { name: "Confirm" }));

      await waitFor(() => expect(resolved).toHaveLength(1));
      await waitFor(() =>
        expect(dialog.getByRole("button", { name: "Confirm" })).toBeEnabled(),
      );
      expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    });

    it("closes the confirmation once the rejection succeeds", async () => {
      const dialog = await openRejectModal();
      fireEvent.click(dialog.getByRole("button", { name: "Confirm" }));
      await waitFor(() =>
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
      );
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
    await screen.findAllByRole("region");
    fireEvent.click(
      screen.getByRole("button", { name: "Dispense Paracetamol 500mg" }),
    );

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Dispense Paracetamol 500mg" }),
      ).toBeDisabled(),
    );
    expect(
      screen.getByRole("button", { name: "Reject Paracetamol 500mg" }),
    ).toBeDisabled();
  });

  describe("grouping by patient and visit date", () => {
    it("shows one panel per visit, oldest visit first", async () => {
      renderOrders();
      await screen.findAllByRole("region");

      const rows = getVisitPanels();
      expect(rows).toHaveLength(3);

      expect(within(rows[0]).getByText("Alice Tan")).toBeInTheDocument();
      expect(within(rows[0]).getByText(/7 October 2026/)).toBeInTheDocument();

      expect(within(rows[1]).getByText("Bob Lim")).toBeInTheDocument();
      expect(within(rows[1]).getByText(/10 October 2026/)).toBeInTheDocument();

      expect(within(rows[2]).getByText("Alice Tan")).toBeInTheDocument();
      expect(within(rows[2]).getByText(/14 October 2026/)).toBeInTheDocument();
    });

    it("gives a patient with several visits a separate panel for each visit date", async () => {
      renderOrders();
      await screen.findAllByRole("region");

      const aliceRows = getVisitPanels().filter((row) =>
        within(row).queryByText("Alice Tan"),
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
      await screen.findAllByRole("region");
      const [firstVisit, , secondVisit] = getVisitPanels().map((row) =>
        within(row),
      );

      // First visit: its own diagnoses and orders, none from the later visit
      expect(firstVisit.getByText("Back pain")).toBeInTheDocument();
      expect(firstVisit.getByText("Paracetamol 500mg")).toBeInTheDocument();
      expect(firstVisit.queryByText("Sore throat")).not.toBeInTheDocument();
      expect(
        firstVisit.queryByText("Amoxicillin 500mg"),
      ).not.toBeInTheDocument();

      // Second visit: only what was made on 14 October
      expect(secondVisit.getByText("Respiratory:")).toBeInTheDocument();
      expect(secondVisit.getByText("Sore throat")).toBeInTheDocument();
      expect(secondVisit.getByText("Amoxicillin 500mg")).toBeInTheDocument();
      expectStockItem(secondVisit, {
        brand: "Amoxil",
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
        secondVisit.queryByText("Paracetamol 500mg"),
      ).not.toBeInTheDocument();
      expect(
        secondVisit.queryByText("Unknown medication"),
      ).not.toBeInTheDocument();
    });

    it("labels a diagnosis with its category only when it has one", async () => {
      renderOrders();
      await screen.findAllByRole("region");
      const firstVisit = within(getVisitPanels()[0]);

      expect(firstVisit.getByText("Back pain").closest("li")).toHaveTextContent(
        /^Musculoskeletal: Back pain$/,
      );
      expect(firstVisit.getByText("Cough").closest("li")).toHaveTextContent(
        /^Cough$/,
      );
    });

    it("shows a placeholder for a visit with no diagnoses", async () => {
      renderOrders();
      await screen.findAllByRole("region");
      const bobVisit = within(getVisitPanels()[1]);

      expect(bobVisit.getByText("None recorded")).toBeInTheDocument();
      expect(bobVisit.getByText("Ibuprofen 200mg")).toBeInTheDocument();
      expectStockItem(bobVisit, {
        brand: "Nurofen",
        expiry: "30/09/2027",
        location: "Shelf D",
        quantity: "5 tablets",
      });
    });

    it("resolves the order from the visit whose button was pressed", async () => {
      renderOrders();
      await screen.findAllByRole("region");
      const secondVisit = within(getVisitPanels()[2]);

      fireEvent.click(
        secondVisit.getByRole("button", { name: "Dispense Amoxicillin 500mg" }),
      );
      await waitFor(() =>
        expect(resolved).toContainEqual({ orderId: 33, status: "APPROVED" }),
      );

      fireEvent.click(
        secondVisit.getByRole("button", { name: "Reject Amoxicillin 500mg" }),
      );
      fireEvent.click(
        within(await screen.findByRole("alertdialog")).getByRole("button", {
          name: "Confirm",
        }),
      );
      await waitFor(() =>
        expect(resolved).toContainEqual({ orderId: 33, status: "CANCELLED" }),
      );
    });
  });
});
