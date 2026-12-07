import type { Context } from "@/server/context";
import { initTRPC } from "@trpc/server";
import { drizzle } from "drizzle-orm/pg-proxy";
import { medicationStockRouter } from "@/server/routers/medication_stock_router";

const { execute } = vi.hoisted(() => ({ execute: vi.fn() }));
vi.mock("@/db/drizzle", () => ({ db: drizzle(execute) }));
vi.mock("@/server/trpc", () => {
  const t = initTRPC.create();
  return { router: t.router, protectedProcedure: t.procedure };
});
vi.mock("@/db/withUserTransaction", () => ({ withUserTransaction: vi.fn() }));

const caller = medicationStockRouter.createCaller({} as Context);

beforeEach(() => {
  execute.mockImplementation(async (query: string) => ({
    rows: query.startsWith("select count(*)") ? [{ count: 3 }] : [],
  }));
});

it("uses the same case-insensitive search for rows and total before pagination", async () => {
  const result = await caller.listWithBrandAndActiveIngredient({
    page: 2,
    pageSize: 10,
    search: "  Pan_AD%\\ol  ",
  });
  expect(result).toEqual({ items: [], total: 3 });
  const calls = execute.mock.calls;
  expect(calls).toHaveLength(2);
  for (const [query, params] of calls) {
    expect(query).toContain('"medication_stock"."quantity" <>');
    expect(query).toContain('"medication_stock"."location" ilike');
    expect(query).toContain('"medication_stock"."remarks" ilike');
    expect(query).toContain('"medication_brands"."name" ilike');
    expect(query).toContain('"medication_active_ingredients"."name" ilike');
    expect(
      params.filter(
        (p: unknown) =>
          typeof p === "string" &&
          p !== "active" &&
          // Available-batch totals also bind expiryCutoff() as an ISO date.
          !/^\d{4}-\d{2}-\d{2}T/.test(p),
      ),
    ).toEqual(Array(4).fill("%Pan\\_AD\\%\\\\ol%"));
    expect(query).not.toContain("Pan_AD");
  }
  const [rowsSql, rowsParams] = calls.find(
    ([query]) => !query.startsWith("select count(*)"),
  )!;
  expect(rowsSql).toMatch(/limit \$\d+ offset \$\d+/);
  expect(rowsParams.slice(-2)).toEqual([10, 10]);
});

it.each([undefined, "", "   "])(
  "leaves the unfiltered list unchanged for %j",
  async (search) => {
    await caller.listWithBrandAndActiveIngredient({
      page: 1,
      pageSize: 10,
      search,
    });
    for (const [query] of execute.mock.calls)
      expect(query).not.toContain("ilike");
  },
);

it("rejects overlong search before querying", async () => {
  await expect(
    caller.listWithBrandAndActiveIngredient({
      page: 1,
      pageSize: 10,
      search: "x".repeat(256),
    }),
  ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  expect(execute).not.toHaveBeenCalled();
});
