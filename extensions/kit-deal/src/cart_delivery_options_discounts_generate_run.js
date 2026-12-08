import { logConfiguration } from "./configuration-log.js";
import { evaluateShipping } from "./shipping.js";
import { validateConfiguration } from "./configuration.js";

/**
 * @param {import("../generated/api").DeliveryInput} input
 * @returns {import("../generated/api").CartDeliveryOptionsDiscountsGenerateRunResult}
 */
export function cartDeliveryOptionsDiscountsGenerateRun(input) {
  const config = validateConfiguration(
    input?.discount?.metafield?.jsonValue,
  );

  logConfiguration("shipping", config);

  const result = evaluateShipping(input);

  if (!result) {
    return { operations: [] };
  }

  return {
    operations: [{
      deliveryDiscountsAdd: {
        candidates: [{
          message: "Kit deal: free shipping",
          targets: result.optionHandles.map((handle) => ({
            deliveryOption: { handle },
          })),
          value: {
            percentage: { value: 100 },
          },
        }],
        selectionStrategy: "ALL",
      },
    }],
  };
}
