// @vitest-environment node
//
// Integration tests for the medication stock router and the
// `log_medication_stock_changes` audit trigger. These run against the local
// Supabase Postgres instance configured in .env so the trigger, the
// `get_current_user_id()` lookup and transaction rollback are exercised for real.
// Prereqs: `supabase start` (or `pnpm seed:db`) so migrations are applied, and at least one login linked to public.users (`pnpm seed:users`).
//
// Runs in the node environment (not jsdom) because src/lib/envVariables.ts
// switches on `typeof window` and only exposes DATABASE_URL server-side.
import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import { randomInt, randomUUID } from "crypto";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { appRouter } from "@/server/routers/_app";
import { db } from "@/db/drizzle";
import { withUserTransaction } from "@/db/withUserTransaction";
import type { Context } from "@/server/context";
import { users } from "@/db/schema";
import { getLinkedTestUser } from "./testUsers";
import {
  medicationBrands,
  medicationStock,
  stockChanges,
  medicationActiveIngredients,
} from "@/db/schema/pharmacy";
import type { StockStatus } from "@/types/medication-stock";
import { MAX_STOCK_PAGE_SIZE } from "@/lib/constants/medicationStock";

// Sentinel expiry that marks rows created by this file (splits inherit it from
// their parent), so tests can find and clean up only their own stock.
const TEST_EXPIRY = new Date("2099-12-31");

const SEED_STOCK = {
  quantity: 100,
  expiry: TEST_EXPIRY,
  location: "Shelf A",
  stockStatus: "active",
  remarks: "initial remarks",
} as const;

// protectedProcedure reads only ctx.user and looks up ctx.appUser itself, so a
// minimal context is enough, but authUserId must be linked to a public.users
// row (see getLinkedTestUser) or the call fails with FORBIDDEN.
function callerFor(authUserId: string) {
  return appRouter.createCaller({
    user: { id: authUserId },
  } as unknown as Context);
}

type Caller = ReturnType<typeof callerFor>;
type StockListItem = Awaited<
  ReturnType<
    Caller["medicationStockRouter"]["listWithBrandAndActiveIngredient"]
  >
>["items"][number];

// Reads every page of the stock list, so tests can find their own rows
// wherever they sort among the seeded stock.
async function listAllStock(caller: Caller) {
  const items: StockListItem[] = [];
  let total = Infinity;

  for (let page = 1; items.length < total; page++) {
    const result =
      await caller.medicationStockRouter.listWithBrandAndActiveIngredient({
        page,
        pageSize: MAX_STOCK_PAGE_SIZE,
      });
    if (result.items.length === 0) {
      throw new Error("Stock list ran out of pages before reaching its total");
    }
    items.push(...result.items);
    total = result.total;
  }

  return items;
}

describe("medicationStockRouter + stock change trigger (integration)", () => {
  let userId: string;
  let authUserId: string;
  let brandId: number;
  let caller: ReturnType<typeof callerFor>;

  // All stock rows created by this file, so tests can assert nothing was persisted.
  async function testStockRows() {
    return db
      .select()
      .from(medicationStock)
      .where(
        and(
          eq(medicationStock.medicationBrandId, brandId),
          eq(medicationStock.expiry, TEST_EXPIRY),
        ),
      )
      .orderBy(asc(medicationStock.id));
  }

  async function changesFor(stockId: number) {
    return db
      .select()
      .from(stockChanges)
      .where(eq(stockChanges.stockId, stockId))
      .orderBy(asc(stockChanges.id));
  }

  // Creates a stock row through the router (so its insert history is logged)
  // and returns it along with the number of history rows the insert produced.
  async function createStock(
    overrides: Partial<{
      quantity: number;
      location: string;
      remarks: string;
    }> = {},
  ) {
    const stock = await caller.medicationStockRouter.create({
      medicationBrandId: brandId,
      ...SEED_STOCK,
      ...overrides,
    });
    const insertChanges = await changesFor(stock.id);
    return { stock, insertChangeCount: insertChanges.length };
  }

  async function insertStock(stockStatus: StockStatus) {
    const stock = await withUserTransaction(userId, async (tx) => {
      const [row] = await tx
        .insert(medicationStock)
        .values({
          medicationBrandId: brandId,
          ...SEED_STOCK,
          stockStatus,
        })
        .returning();

      return row;
    });

    return {
      stock,
      insertChangeCount: (await changesFor(stock.id)).length,
    };
  }

  async function cleanUpStock() {
    const rows = await testStockRows();
    const ids = rows.map((r) => r.id);
    if (ids.length === 0) return;
    // stock_changes FK-references medication_stock, so delete history first.
    await db.delete(stockChanges).where(inArray(stockChanges.stockId, ids));
    await db.delete(medicationStock).where(inArray(medicationStock.id, ids));
  }

  beforeAll(async () => {
    // stock_changes FK-references public.users; reuse an existing seeded user.
    ({ userId, authUserId } = await getLinkedTestUser());

    // Reuse a seeded brand: the brand seed inserts explicit ids, so inserting
    // a new brand here can collide with the out-of-sync id sequence.
    const [brand] = await db
      .select({ id: medicationBrands.id })
      .from(medicationBrands)
      .limit(1);
    if (!brand) {
      throw new Error(
        "No medication_brands row found. Run `pnpm seed:db` against local " +
          "Supabase before running the router integration tests.",
      );
    }
    brandId = brand.id;

    caller = callerFor(authUserId);
  });

  afterEach(async () => {
    await cleanUpStock();
  });

  afterAll(async () => {
    await cleanUpStock();
  });

  describe("on insert", () => {
    it("logs every populated field against the acting user", async () => {
      const { stock } = await createStock();

      const changes = await changesFor(stock.id);
      expect(
        changes.map(({ field, previousValue, newValue }) => ({
          field,
          previousValue,
          newValue,
        })),
      ).toEqual([
        { field: "quantity", previousValue: "0", newValue: "100" },
        { field: "location", previousValue: "", newValue: "Shelf A" },
        { field: "stock_status", previousValue: "", newValue: "active" },
        { field: "remarks", previousValue: "", newValue: "initial remarks" },
      ]);
      expect(changes.every((c) => c.userId === userId)).toBe(true);
    });

    it("does not log remarks when they are omitted", async () => {
      const stock = await caller.medicationStockRouter.create({
        medicationBrandId: brandId,
        quantity: SEED_STOCK.quantity,
        expiry: SEED_STOCK.expiry,
        location: SEED_STOCK.location,
        stockStatus: SEED_STOCK.stockStatus,
      });

      const fields = (await changesFor(stock.id)).map((c) => c.field);
      expect(fields).toEqual(["quantity", "location", "stock_status"]);
    });

    it("stores blank remarks as null", async () => {
      const { stock } = await createStock({ remarks: "   " });

      expect(stock.remarks).toBeNull();
    });

    it.each([0, -1])("rejects a %s quantity", async (quantity) => {
      await expect(
        caller.medicationStockRouter.create({
          medicationBrandId: brandId,
          ...SEED_STOCK,
          quantity,
        }),
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });

      expect(await testStockRows()).toHaveLength(0);
    });

    it("rejects creating reserved stock", async () => {
      await expect(
        caller.medicationStockRouter.create({
          medicationBrandId: brandId,
          ...SEED_STOCK,
          stockStatus: "reserved",
        }),
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });

      expect(await testStockRows()).toHaveLength(0);
    });

    it("rejects creating dispensed stock", async () => {
      await expect(
        caller.medicationStockRouter.create({
          medicationBrandId: brandId,
          ...SEED_STOCK,
          stockStatus: "dispensed",
        }),
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });

      expect(await testStockRows()).toHaveLength(0);
    });

    it.each(["active", "discarded", "donated"] as const)(
      "allows creating %s stock",
      async (status) => {
        const stock = await caller.medicationStockRouter.create({
          medicationBrandId: brandId,
          ...SEED_STOCK,
          stockStatus: status,
        });

        const rows = await testStockRows();

        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({
          id: stock.id,
          stockStatus: status,
          quantity: SEED_STOCK.quantity,
        });
      },
    );
  });

  describe("on update", () => {
    it("logs only the fields that changed", async () => {
      const { stock, insertChangeCount } = await createStock();

      // remarks is passed unchanged so it should not be logged
      await caller.medicationStockRouter.update({
        id: stock.id,
        location: "Shelf B",
        remarks: SEED_STOCK.remarks,
      });

      const updateChanges = (await changesFor(stock.id)).slice(
        insertChangeCount,
      );
      expect(updateChanges).toHaveLength(1);
      expect(updateChanges[0]).toMatchObject({
        field: "location",
        previousValue: "Shelf A",
        newValue: "Shelf B",
        userId,
      });
    });

    it("logs one row per changed field with previous and new values", async () => {
      const { stock, insertChangeCount } = await createStock();

      await caller.medicationStockRouter.update({
        id: stock.id,
        location: "Shelf C",
        stockStatus: "discarded",
        remarks: "expired early",
      });

      const updateChanges = (await changesFor(stock.id)).slice(
        insertChangeCount,
      );
      expect(
        updateChanges.map(({ field, previousValue, newValue }) => ({
          field,
          previousValue,
          newValue,
        })),
      ).toEqual([
        { field: "location", previousValue: "Shelf A", newValue: "Shelf C" },
        {
          field: "stock_status",
          previousValue: "active",
          newValue: "discarded",
        },
        {
          field: "remarks",
          previousValue: "initial remarks",
          newValue: "expired early",
        },
      ]);
    });

    it("logs clearing remarks as a change to an empty string", async () => {
      const { stock, insertChangeCount } = await createStock();

      // An empty string is normalised to null by the router
      await caller.medicationStockRouter.update({ id: stock.id, remarks: "" });

      const updateChanges = (await changesFor(stock.id)).slice(
        insertChangeCount,
      );
      expect(updateChanges).toHaveLength(1);
      expect(updateChanges[0]).toMatchObject({
        field: "remarks",
        previousValue: "initial remarks",
        newValue: "",
      });
    });

    it("logs nothing when no values actually change", async () => {
      const { stock, insertChangeCount } = await createStock();

      await caller.medicationStockRouter.update({
        id: stock.id,
        location: SEED_STOCK.location,
        stockStatus: SEED_STOCK.stockStatus,
        remarks: SEED_STOCK.remarks,
      });

      expect(await changesFor(stock.id)).toHaveLength(insertChangeCount);
    });

    it.each(["reserved", "dispensed"] as const)(
      "rejects editing the location and remarks of %s stock",
      async (status) => {
        const { stock, insertChangeCount } = await insertStock(status);

        await expect(
          caller.medicationStockRouter.update({
            id: stock.id,
            location: "Shelf B",
            remarks: "changed remarks",
          }),
        ).rejects.toMatchObject({
          code: "CONFLICT",
        });

        expect(await testStockRows()).toEqual([stock]);
        expect(await changesFor(stock.id)).toHaveLength(insertChangeCount);
      },
    );

    it.each(["reserved", "dispensed"] as const)(
      "rejects changing existing %s stock to active",
      async (status) => {
        const { stock, insertChangeCount } = await insertStock(status);

        await expect(
          caller.medicationStockRouter.update({
            id: stock.id,
            stockStatus: "active",
            remarks: SEED_STOCK.remarks,
          }),
        ).rejects.toMatchObject({
          code: "CONFLICT",
        });

        expect(await testStockRows()).toEqual([stock]);
        expect(await changesFor(stock.id)).toHaveLength(insertChangeCount);
      },
    );

    it.each(["reserved", "dispensed"] as const)(
      "rejects changing active stock to %s",
      async (status) => {
        const { stock, insertChangeCount } = await createStock();

        await expect(
          caller.medicationStockRouter.update({
            id: stock.id,
            stockStatus: status,
            remarks: SEED_STOCK.remarks,
          }),
        ).rejects.toMatchObject({
          code: "BAD_REQUEST",
        });

        expect(await testStockRows()).toEqual([stock]);
        expect(await changesFor(stock.id)).toHaveLength(insertChangeCount);
      },
    );

    it.each(["active", "discarded", "donated"] as const)(
      "allows editing the location of %s stock",
      async (status) => {
        const { stock } = await insertStock(status);

        await caller.medicationStockRouter.update({
          id: stock.id,
          location: "Shelf B",
          remarks: SEED_STOCK.remarks,
        });

        const [row] = await testStockRows();

        expect(row).toEqual({
          ...stock,
          location: "Shelf B",
        });
      },
    );

    it.each(["active", "discarded", "donated"] as const)(
      "allows changing discarded stock to %s",
      async (status) => {
        const { stock } = await insertStock("discarded");

        await caller.medicationStockRouter.update({
          id: stock.id,
          stockStatus: status,
          remarks: SEED_STOCK.remarks,
        });

        const [row] = await testStockRows();

        expect(row).toEqual({
          ...stock,
          stockStatus: status,
        });
      },
    );

    it("rejects editing a row that was split away since the dialog opened", async () => {
      // Given - the edit dialog opened on a row that has since been split
      // (as an order taking part of it would)
      const { stock: parent } = await createStock();
      await caller.medicationStockRouter.createSplits({
        parentId: parent.id,
        splits: [
          {
            quantity: 30,
            location: SEED_STOCK.location,
            stockStatus: "active",
          },
          { quantity: 70, location: "Shelf Z", stockStatus: "active" },
        ],
      });
      const before = await testStockRows();

      // When / Then - saving refuses instead of updating the hidden row
      await expect(
        caller.medicationStockRouter.update({
          id: parent.id,
          location: "Shelf B",
          remarks: SEED_STOCK.remarks,
        }),
      ).rejects.toMatchObject({
        code: "CONFLICT",
        message: expect.stringMatching(/reopen the row/),
      });
      expect(await testStockRows()).toEqual(before);
    });

    it("explains that reserved stock is managed from Orders", async () => {
      const { stock } = await insertStock("reserved");

      await expect(
        caller.medicationStockRouter.update({
          id: stock.id,
          location: "Shelf B",
          remarks: SEED_STOCK.remarks,
        }),
      ).rejects.toMatchObject({
        code: "CONFLICT",
        message: expect.stringMatching(/Manage it from Orders/),
      });
    });

    it("returns NOT_FOUND when updating a nonexistent stock", async () => {
      const { stock } = await createStock();

      // Delete the fixture so this ID is guaranteed not to exist.
      await cleanUpStock();

      await expect(
        caller.medicationStockRouter.update({
          id: stock.id,
          location: "Shelf B",
          remarks: "changed remarks",
        }),
      ).rejects.toMatchObject({
        code: "NOT_FOUND",
      });

      expect(await testStockRows()).toHaveLength(0);
    });
  });

  describe("createSplits()", () => {
    it("logs the inserted splits and the parent quantity dropping to 0", async () => {
      const { stock: parent, insertChangeCount } = await createStock();

      await caller.medicationStockRouter.createSplits({
        parentId: parent.id,
        splits: [
          { quantity: 60, location: "Shelf D", stockStatus: "active" },
          { quantity: 40, location: "Shelf E", stockStatus: "donated" },
        ],
      });

      const parentUpdateChanges = (await changesFor(parent.id)).slice(
        insertChangeCount,
      );
      expect(parentUpdateChanges).toHaveLength(1);
      expect(parentUpdateChanges[0]).toMatchObject({
        field: "quantity",
        previousValue: "100",
        newValue: "0",
        userId,
      });

      const children = (await testStockRows()).filter(
        (r) => r.id !== parent.id,
      );
      expect(children).toHaveLength(2);
      for (const child of children) {
        const quantityChange = (await changesFor(child.id)).find(
          (c) => c.field === "quantity",
        );
        expect(quantityChange).toMatchObject({
          previousValue: "0",
          newValue: String(child.quantity),
          userId,
        });
      }
    });

    it("rolls back the splits and their history when validation fails", async () => {
      const { stock: parent, insertChangeCount } = await createStock();

      // Split quantities exceed the parent's quantity
      await expect(
        caller.medicationStockRouter.createSplits({
          parentId: parent.id,
          splits: [
            { quantity: 80, location: "Shelf D", stockStatus: "active" },
            { quantity: 80, location: "Shelf E", stockStatus: "active" },
          ],
        }),
      ).rejects.toThrow();

      const rows = await testStockRows();
      expect(rows).toHaveLength(1);
      expect(rows[0].quantity).toBe(SEED_STOCK.quantity);
      expect(await changesFor(parent.id)).toHaveLength(insertChangeCount);
    });

    it.each(["reserved", "dispensed"] as const)(
      "rejects splitting %s stock",
      async (status) => {
        const { stock: parent, insertChangeCount } = await insertStock(status);

        await expect(
          caller.medicationStockRouter.createSplits({
            parentId: parent.id,
            splits: [
              { quantity: 60, location: "Shelf D", stockStatus: "active" },
              { quantity: 40, location: "Shelf E", stockStatus: "donated" },
            ],
          }),
        ).rejects.toMatchObject({
          code: "CONFLICT",
        });

        expect(await testStockRows()).toEqual([parent]);
        expect(await changesFor(parent.id)).toHaveLength(insertChangeCount);
      },
    );

    it.each(["reserved", "dispensed"] as const)(
      "rejects creating a %s child stock",
      async (status) => {
        const { stock: parent, insertChangeCount } = await createStock();

        await expect(
          caller.medicationStockRouter.createSplits({
            parentId: parent.id,
            splits: [
              { quantity: 60, location: "Shelf D", stockStatus: "active" },
              {
                quantity: 40,
                location: "Shelf E",
                // Deliberately submit invalid input to test runtime validation.
                // @ts-expect-error Restricted statuses are not valid split inputs.
                stockStatus: status,
              },
            ],
          }),
        ).rejects.toMatchObject({
          code: "BAD_REQUEST",
        });

        expect(await testStockRows()).toEqual([parent]);
        expect(await changesFor(parent.id)).toHaveLength(insertChangeCount);
      },
    );

    it.each(["active", "discarded", "donated"] as const)(
      "allows splitting %s stock into children with allowed statuses",
      async (status) => {
        const { stock: parent } = await insertStock(status);

        await expect(
          caller.medicationStockRouter.createSplits({
            parentId: parent.id,
            splits: [
              { quantity: 50, location: "Shelf D", stockStatus: "active" },
              { quantity: 30, location: "Shelf E", stockStatus: "discarded" },
              { quantity: 20, location: "Shelf F", stockStatus: "donated" },
            ],
          }),
        ).resolves.toEqual({ success: true });

        const rows = await testStockRows();
        const updatedParent = rows.find((row) => row.id === parent.id);
        const children = rows.filter((row) => row.id !== parent.id);

        expect(updatedParent).toEqual({
          ...parent,
          quantity: 0,
        });

        expect(children).toHaveLength(3);
        expect(children).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              quantity: 50,
              location: "Shelf D",
              stockStatus: "active",
            }),
            expect.objectContaining({
              quantity: 30,
              location: "Shelf E",
              stockStatus: "discarded",
            }),
            expect.objectContaining({
              quantity: 20,
              location: "Shelf F",
              stockStatus: "donated",
            }),
          ]),
        );
      },
    );
  });

  describe("rollback", () => {
    it("saves neither the stock row nor its history when the transaction throws after an insert", async () => {
      await expect(
        withUserTransaction(userId, async (tx) => {
          await tx
            .insert(medicationStock)
            .values({ medicationBrandId: brandId, ...SEED_STOCK });
          throw new Error("boom");
        }),
      ).rejects.toThrow("boom");

      expect(await testStockRows()).toHaveLength(0);
    });

    it("reverts the update and its history when the transaction throws after an update", async () => {
      const { stock, insertChangeCount } = await createStock();

      await expect(
        withUserTransaction(userId, async (tx) => {
          await tx
            .update(medicationStock)
            .set({ location: "Shelf Z" })
            .where(eq(medicationStock.id, stock.id));
          throw new Error("boom");
        }),
      ).rejects.toThrow("boom");

      const [row] = await testStockRows();
      expect(row.location).toBe(SEED_STOCK.location);
      expect(await changesFor(stock.id)).toHaveLength(insertChangeCount);
    });

    it("does not save the stock row when writing its history fails", async () => {
      // A user id that is not in public.users makes the trigger's insert into
      // stock_changes violate its foreign key
      await expect(
        withUserTransaction(randomUUID(), async (tx) => {
          await tx
            .insert(medicationStock)
            .values({ medicationBrandId: brandId, ...SEED_STOCK });
        }),
      ).rejects.toThrow();

      expect(await testStockRows()).toHaveLength(0);
    });
  });

  describe("user context", () => {
    it("rejects writes made without a user id", async () => {
      await expect(
        db
          .insert(medicationStock)
          .values({ medicationBrandId: brandId, ...SEED_STOCK }),
      ).rejects.toThrow();

      expect(await testStockRows()).toHaveLength(0);
    });

    it("falls back to the app.current_user_id setting", async () => {
      const stockId = await db.transaction(async (tx) => {
        await tx.execute(
          sql`SELECT set_config('app.current_user_id', ${userId}, true)`,
        );
        const [row] = await tx
          .insert(medicationStock)
          .values({ medicationBrandId: brandId, ...SEED_STOCK })
          .returning({ id: medicationStock.id });
        return row.id;
      });

      const changes = await changesFor(stockId);
      expect(changes.length).toBeGreaterThan(0);
      expect(changes.every((c) => c.userId === userId)).toBe(true);
    });

    it("attributes writes made with auth.uid() to the linked public.users row", async () => {
      const stockId = await db.transaction(async (tx) => {
        await tx.execute(
          sql`SELECT set_config('request.jwt.claims', ${JSON.stringify({ sub: authUserId })}, true)`,
        );
        const [row] = await tx
          .insert(medicationStock)
          .values({ medicationBrandId: brandId, ...SEED_STOCK })
          .returning({ id: medicationStock.id });
        return row.id;
      });

      const changes = await changesFor(stockId);
      expect(changes.length).toBeGreaterThan(0);
      expect(changes.every((c) => c.userId === userId)).toBe(true);
    });

    it("rejects writes made with an auth.uid() that is not linked to a user", async () => {
      await expect(
        db.transaction(async (tx) => {
          await tx.execute(
            sql`SELECT set_config('request.jwt.claims', ${JSON.stringify({ sub: randomUUID() })}, true)`,
          );
          await tx
            .insert(medicationStock)
            .values({ medicationBrandId: brandId, ...SEED_STOCK });
        }),
      ).rejects.toThrow();

      expect(await testStockRows()).toHaveLength(0);
    });

    it("attributes writes to a user without a login", async () => {
      const [noLoginUser] = await db
        .insert(users)
        .values({ name: "Stock test user without login" })
        .returning({ id: users.id });

      try {
        const stockId = await withUserTransaction(
          noLoginUser.id,
          async (tx) => {
            const [row] = await tx
              .insert(medicationStock)
              .values({ medicationBrandId: brandId, ...SEED_STOCK })
              .returning({ id: medicationStock.id });
            return row.id;
          },
        );

        const changes = await changesFor(stockId);
        expect(changes.length).toBeGreaterThan(0);
        expect(changes.every((c) => c.userId === noLoginUser.id)).toBe(true);
      } finally {
        // stock_changes references the user, so drop the history first.
        await cleanUpStock();
        await db.delete(users).where(eq(users.id, noLoginUser.id));
      }
    });

    it("skips logging when app.bypass_triggers is set", async () => {
      const stockId = await db.transaction(async (tx) => {
        await tx.execute(
          sql`SELECT set_config('app.bypass_triggers', 'true', true)`,
        );
        const [row] = await tx
          .insert(medicationStock)
          .values({ medicationBrandId: brandId, ...SEED_STOCK })
          .returning({ id: medicationStock.id });
        return row.id;
      });

      expect(await changesFor(stockId)).toHaveLength(0);
    });
  });
});

/** UTC midnight `days` from today, as the create form stores an expiry. */
function daysFromToday(days: number) {
  const today = new Date();
  return new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) +
      days * 86_400_000,
  );
}

describe("medicationStockRouter low-stock flags (integration)", () => {
  let caller: ReturnType<typeof callerFor>;
  let userId: string;
  let ingredientA: number;
  let ingredientB: number;
  let brandA: number;
  let brandB: number;
  let brandC: number;

  const ingredientIds: number[] = [];
  const brandIds: number[] = [];

  // Negative IDs avoid collisions with seeded positive IDs and their sequences.
  async function createIngredient(fallBelow: number) {
    const [ingredient] = await db
      .insert(medicationActiveIngredients)
      .values({
        id: -randomInt(1, 2_147_483_647),
        name: `Low-stock test ${randomUUID()}`,
        unitOfMeasurement: "pill",
        fallBelow,
      })
      .returning();

    ingredientIds.push(ingredient.id);
    return ingredient.id;
  }

  async function createBrand(activeIngredientId: number) {
    const [brand] = await db
      .insert(medicationBrands)
      .values({
        id: -randomInt(1, 2_147_483_647),
        name: `Low-stock brand ${randomUUID()}`,
        activeIngredientId,
      })
      .returning();

    brandIds.push(brand.id);
    return brand.id;
  }

  async function createBatch(
    medicationBrandId: number,
    quantity: number,
    stockStatus: StockStatus = "active",
    expiry: Date = SEED_STOCK.expiry,
  ) {
    return withUserTransaction(userId, async (tx) => {
      const [stock] = await tx
        .insert(medicationStock)
        .values({
          ...SEED_STOCK,
          medicationBrandId,
          quantity,
          stockStatus,
          expiry,
        })
        .returning();

      return stock;
    });
  }

  async function fetchBatches(ids: number[]) {
    const rows = await listAllStock(caller);

    // Return only this test's records, in the requested order.
    return ids.map((id) => {
      const row = rows.find((item) => item.id === id);
      if (!row) {
        throw new Error(`Expected stock ${id} in query result`);
      }
      return row;
    });
  }

  async function cleanUpBatches() {
    if (brandIds.length === 0) return;

    const rows = await db
      .select({ id: medicationStock.id })
      .from(medicationStock)
      .where(inArray(medicationStock.medicationBrandId, brandIds));

    const ids = rows.map((row) => row.id);
    if (ids.length === 0) return;

    await db.delete(stockChanges).where(inArray(stockChanges.stockId, ids));
    await db.delete(medicationStock).where(inArray(medicationStock.id, ids));
  }

  beforeAll(async () => {
    const testUser = await getLinkedTestUser();
    userId = testUser.userId;
    caller = callerFor(testUser.authUserId);

    ingredientA = await createIngredient(100);
    ingredientB = await createIngredient(50);

    brandA = await createBrand(ingredientA);
    brandB = await createBrand(ingredientA);
    brandC = await createBrand(ingredientB);
  });

  afterEach(async () => {
    await cleanUpBatches();

    // Restore the threshold changed by the threshold-update test.
    if (ingredientA !== undefined) {
      await db
        .update(medicationActiveIngredients)
        .set({ fallBelow: 100 })
        .where(eq(medicationActiveIngredients.id, ingredientA));
    }
  });

  afterAll(async () => {
    await cleanUpBatches();

    if (brandIds.length > 0) {
      await db
        .delete(medicationBrands)
        .where(inArray(medicationBrands.id, brandIds));
    }

    if (ingredientIds.length > 0) {
      await db
        .delete(medicationActiveIngredients)
        .where(inArray(medicationActiveIngredients.id, ingredientIds));
    }
  });

  it.each([
    { quantities: [40, 50], expected: true, label: "below" },
    { quantities: [40, 60], expected: true, label: "equal to" },
    { quantities: [60, 60], expected: false, label: "above" },
  ])(
    "flags batches correctly when their combined total is $label the threshold",
    async ({ quantities, expected }) => {
      const first = await createBatch(brandA, quantities[0]);
      const second = await createBatch(brandA, quantities[1]);

      const rows = await fetchBatches([first.id, second.id]);

      expect(rows.map((row) => row.isLowStock)).toEqual([expected, expected]);
    },
  );

  it("combines quantities across brands sharing an ingredient", async () => {
    const first = await createBatch(brandA, 60);
    const second = await createBatch(brandB, 60);

    const rows = await fetchBatches([first.id, second.id]);

    // Each batch is below 100, but their combined total is 120.
    expect(rows.map((row) => row.isLowStock)).toEqual([false, false]);
  });

  it("counts active batches on other pages towards the total", async () => {
    await createBatch(brandA, 60);
    const batch = await createBatch(brandA, 60);

    // Request a one-row page that holds only `batch`, so the other batch is
    // on a different page.
    const position = (await listAllStock(caller)).findIndex(
      (row) => row.id === batch.id,
    );
    const { items } =
      await caller.medicationStockRouter.listWithBrandAndActiveIngredient({
        page: position + 1,
        pageSize: 1,
      });

    expect(items.map((row) => row.id)).toEqual([batch.id]);
    // 60 on its own is below the threshold of 100; both batches total 120.
    expect(items[0].isLowStock).toBe(false);
  });

  it("keeps totals and thresholds separate for different ingredients", async () => {
    const first = await createBatch(brandA, 60); // Threshold: 100
    const second = await createBatch(brandC, 60); // Threshold: 50

    const rows = await fetchBatches([first.id, second.id]);

    expect(rows.map((row) => row.isLowStock)).toEqual([true, false]);
  });

  it.each(["reserved", "dispensed", "donated", "discarded"] as const)(
    "excludes %s stock from totals and does not flag its row",
    async (status) => {
      const active = await createBatch(brandA, 40);
      const inactive = await createBatch(brandA, 1000, status);

      const rows = await fetchBatches([active.id, inactive.id]);

      expect(rows.map((row) => row.isLowStock)).toEqual([true, false]);
    },
  );

  it("does not flag stock when the ingredient has no active batches", async () => {
    const batch = await createBatch(brandA, 40, "reserved");

    const [row] = await fetchBatches([batch.id]);

    expect(row.isLowStock).toBe(false);
  });

  it("flags an ingredient whose only active batch has expired", async () => {
    // Nothing can be ordered from it, so it is low (out), not healthy.
    const batch = await createBatch(brandA, 1000, "active", daysFromToday(-1));

    const [row] = await fetchBatches([batch.id]);

    expect(row.isLowStock).toBe(true);
  });

  it("counts stock expiring today as available (usable through its expiry day)", async () => {
    const batch = await createBatch(brandA, 1000, "active", daysFromToday(0));

    const [row] = await fetchBatches([batch.id]);

    expect(row.isLowStock).toBe(false);
  });

  it("groups only available stock by ingredient, using the same expiry rule", async () => {
    await createBatch(brandA, 40, "active", daysFromToday(0));
    await createBatch(brandA, 500, "active", daysFromToday(-1));
    await createBatch(brandB, 7, "active");
    await createBatch(brandA, 900, "reserved");

    const groups =
      await caller.medicationStockRouter.listGroupByActiveIngredient();

    expect(
      Number(groups.find((group) => group.id === ingredientA)?.quantity),
    ).toBe(47);
  });

  it("recalculates the flag after the ingredient threshold changes", async () => {
    const batch = await createBatch(brandA, 80);

    const [before] = await fetchBatches([batch.id]);
    expect(before.isLowStock).toBe(true);

    await db
      .update(medicationActiveIngredients)
      .set({ fallBelow: 50 })
      .where(eq(medicationActiveIngredients.id, ingredientA));

    const [after] = await fetchBatches([batch.id]);
    expect(after.isLowStock).toBe(false);
  });
});

describe("medicationStockRouter list ordering (integration)", () => {
  let caller: ReturnType<typeof callerFor>;
  let userId: string;
  let brandId: number;
  // Tracked by id because some batches here use expiries other than TEST_EXPIRY.
  let createdIds: number[] = [];

  async function createBatch(stockStatus: StockStatus, expiry = TEST_EXPIRY) {
    const stock = await withUserTransaction(userId, async (tx) => {
      const [row] = await tx
        .insert(medicationStock)
        .values({
          ...SEED_STOCK,
          medicationBrandId: brandId,
          stockStatus,
          expiry,
        })
        .returning();

      return row;
    });

    createdIds.push(stock.id);
    return stock;
  }

  // IDs of the given batches, in the order the stock list shows them.
  async function listedOrderOf(batches: { id: number }[]) {
    const ids = new Set(batches.map((batch) => batch.id));
    const rows = await listAllStock(caller);
    return rows.filter((row) => ids.has(row.id)).map((row) => row.id);
  }

  async function cleanUpBatches() {
    if (createdIds.length === 0) return;

    await db
      .delete(stockChanges)
      .where(inArray(stockChanges.stockId, createdIds));
    await db
      .delete(medicationStock)
      .where(inArray(medicationStock.id, createdIds));
    createdIds = [];
  }

  beforeAll(async () => {
    const testUser = await getLinkedTestUser();
    userId = testUser.userId;
    caller = callerFor(testUser.authUserId);

    const [brand] = await db
      .select({ id: medicationBrands.id })
      .from(medicationBrands)
      .limit(1);
    if (!brand) {
      throw new Error("No medication brands found. Seed the database first.");
    }
    brandId = brand.id;
  });

  afterEach(cleanUpBatches);

  it("lists active, then reserved, then discarded/donated, then dispensed", async () => {
    // Created in an order that differs from the expected display order.
    const dispensed = await createBatch("dispensed");
    const discarded = await createBatch("discarded");
    const reserved = await createBatch("reserved");
    const donated = await createBatch("donated");
    const active = await createBatch("active");

    expect(
      await listedOrderOf([dispensed, discarded, reserved, donated, active]),
    ).toEqual([active.id, reserved.id, donated.id, discarded.id, dispensed.id]);
  });

  it("lists active stock by soonest expiry, then oldest batch first", async () => {
    const SOONER_EXPIRY = new Date("2099-06-30");

    const laterExpiry = await createBatch("active");
    const soonerOlder = await createBatch("active", SOONER_EXPIRY);
    const soonerNewer = await createBatch("active", SOONER_EXPIRY);

    // Matches the order orders allocate active stock in.
    expect(
      await listedOrderOf([laterExpiry, soonerOlder, soonerNewer]),
    ).toEqual([soonerOlder.id, soonerNewer.id, laterExpiry.id]);
  });

  it("lists expired active stock first, so it is not missed", async () => {
    const unexpired = await createBatch("active");
    const reserved = await createBatch("reserved");
    // Created after `unexpired`, so only its expiry can put it first: active
    // stock with equal expiries is listed oldest batch first.
    const expired = await createBatch("active", new Date("2000-01-01"));

    expect(await listedOrderOf([unexpired, reserved, expired])).toEqual([
      expired.id,
      unexpired.id,
      reserved.id,
    ]);
  });

  it.each(["reserved", "discarded", "donated", "dispensed"] as const)(
    "lists %s stock newest first regardless of expiry",
    async (status) => {
      const older = await createBatch(status, new Date("2099-06-30"));
      const newer = await createBatch(status);

      expect(await listedOrderOf([older, newer])).toEqual([newer.id, older.id]);
    },
  );
  it("splits the ordered list into consecutive pages", async () => {
    for (const status of [
      "active",
      "reserved",
      "donated",
      "dispensed",
    ] as const) {
      await createBatch(status);
    }

    const all = await listAllStock(caller);
    const pages = await Promise.all(
      [1, 2].map((page) =>
        caller.medicationStockRouter.listWithBrandAndActiveIngredient({
          page,
          pageSize: 2,
        }),
      ),
    );

    expect(pages.flatMap((page) => page.items.map((row) => row.id))).toEqual(
      all.slice(0, 4).map((row) => row.id),
    );
  });

  it("reports the total number of listed stock, excluding empty batches", async () => {
    await createBatch("active");
    const before = await listAllStock(caller);

    await createBatch("active");
    await withUserTransaction(userId, async (tx) => {
      await tx
        .insert(medicationStock)
        .values({ ...SEED_STOCK, medicationBrandId: brandId, quantity: 0 });
    });

    const { total } =
      await caller.medicationStockRouter.listWithBrandAndActiveIngredient({
        page: 1,
        pageSize: 1,
      });

    expect(total).toBe(before.length + 1);
  });

  it("returns no rows for a page past the end", async () => {
    const { total } =
      await caller.medicationStockRouter.listWithBrandAndActiveIngredient({
        page: 1,
        pageSize: MAX_STOCK_PAGE_SIZE,
      });

    const pastEnd =
      await caller.medicationStockRouter.listWithBrandAndActiveIngredient({
        page: Math.floor(total / MAX_STOCK_PAGE_SIZE) + 2,
        pageSize: MAX_STOCK_PAGE_SIZE,
      });

    expect(pastEnd).toEqual({ items: [], total });
  });

  it.each([
    { page: 0, pageSize: 10 },
    { page: 1, pageSize: 0 },
    { page: 1, pageSize: MAX_STOCK_PAGE_SIZE + 1 },
    { page: 1.5, pageSize: 10 },
  ])("rejects page $page with page size $pageSize", async (input) => {
    await expect(
      caller.medicationStockRouter.listWithBrandAndActiveIngredient(input),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});

describe("medicationStockRouter orderable medicines (integration)", () => {
  let caller: ReturnType<typeof callerFor>;
  let userId: string;

  const ingredientIds: number[] = [];
  const brandIds: number[] = [];

  // A shared prefix keeps this test's medicines next to each other in the
  // list, wherever the seeded medicines sort.
  const namePrefix = `Order list test ${randomUUID()}`;

  // Creates an ingredient with one in-stock batch, so it can be ordered.
  // Negative IDs avoid collisions with seeded positive IDs and their sequences.
  async function createOrderableIngredient(name: string) {
    const [ingredient] = await db
      .insert(medicationActiveIngredients)
      .values({
        id: -randomInt(1, 2_147_483_647),
        name: `${namePrefix} ${name}`,
        unitOfMeasurement: "pill",
        fallBelow: 0,
      })
      .returning();
    ingredientIds.push(ingredient.id);

    const [brand] = await db
      .insert(medicationBrands)
      .values({
        id: -randomInt(1, 2_147_483_647),
        name: `Order list brand ${randomUUID()}`,
        activeIngredientId: ingredient.id,
      })
      .returning();
    brandIds.push(brand.id);

    await withUserTransaction(userId, (tx) =>
      tx
        .insert(medicationStock)
        .values({ ...SEED_STOCK, medicationBrandId: brand.id }),
    );

    return ingredient.id;
  }

  beforeAll(async () => {
    const testUser = await getLinkedTestUser();
    userId = testUser.userId;
    caller = callerFor(testUser.authUserId);
  });

  afterAll(async () => {
    if (brandIds.length > 0) {
      const stockIds = (
        await db
          .select({ id: medicationStock.id })
          .from(medicationStock)
          .where(inArray(medicationStock.medicationBrandId, brandIds))
      ).map((row) => row.id);

      if (stockIds.length > 0) {
        await db
          .delete(stockChanges)
          .where(inArray(stockChanges.stockId, stockIds));
        await db
          .delete(medicationStock)
          .where(inArray(medicationStock.id, stockIds));
      }
      await db
        .delete(medicationBrands)
        .where(inArray(medicationBrands.id, brandIds));
    }

    if (ingredientIds.length > 0) {
      await db
        .delete(medicationActiveIngredients)
        .where(inArray(medicationActiveIngredients.id, ingredientIds));
    }
  });

  it("lists medicines alphabetically, ignoring case", async () => {
    // Created out of order, and "Bravo" is capitalised so a case-sensitive
    // sort would put it before "alpha".
    const charlie = await createOrderableIngredient("charlie");
    const alpha = await createOrderableIngredient("alpha");
    const bravo = await createOrderableIngredient("Bravo");

    const ids = new Set([alpha, bravo, charlie]);
    const listed =
      await caller.medicationStockRouter.listGroupByActiveIngredient();

    expect(
      listed.filter((row) => ids.has(row.id)).map((row) => row.id),
    ).toEqual([alpha, bravo, charlie]);
  });
});
