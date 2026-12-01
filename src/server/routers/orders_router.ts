import { router, protectedProcedure } from "@/server/trpc";
import { withUserTransaction } from "@/db/withUserTransaction";
import { createOrderInput } from "@/server/schemas/orders";
import { createOrderInTransaction } from "@/server/utils/createOrder";

export const ordersRouter = router({
  /**
   * Places an order against the available stock of one active ingredient.
   *
   * Allocation walks the active, unexpired stock of the specified active ingredient
   *  - stock fully consumed by the order is toggled active -> reserved
   *  - the final stock, if only partly consumed, is split the same way
   *    `medicationStockRouter.createSplits` (parent set to 0, qty of child stocks = qty of parent stock)
   *
   * Each reserved stock is recorded in `order_items`. Reserved stock is not
   * editable, so its quantity is the amount it contributed to the order.
   */
  create: protectedProcedure
    .input(createOrderInput)
    .mutation(async ({ input, ctx }) => {
      return withUserTransaction(ctx.appUser.id, (tx) =>
        createOrderInTransaction(tx, input),
      );
    }),
});
