import { validateConfiguration } from "./configuration.js";

/**
 * Return the eligible kit tier and line IDs, or null.
 * No Shopify API calls and no generated-type dependencies.
 */
export function evaluateKit(input) {
  try {
    const config = validateConfiguration(
      input?.discount?.metafield?.jsonValue,
    );

    if (
      !config ||
      !Array.isArray(input?.discount?.discountClasses) ||
      !input.discount.discountClasses.includes("PRODUCT") ||
      input?.cart?.cost?.subtotalAmount?.currencyCode !==
        config.shipping.currencyCode ||
      !Array.isArray(input?.cart?.lines)
    ) {
      return null;
    }

    const eligibleTypes = new Set(config.mainGearTypes);
    const kinds = new Set();
    const lineIds = new Set();

    for (const line of input.cart.lines) {
      const merchandise = line?.merchandise;

      if (
        merchandise?.__typename !== "ProductVariant" ||
        merchandise.product?.isGiftCard !== false ||
        !eligibleTypes.has(merchandise.product?.productType) ||
        typeof line.id !== "string" ||
        line.id.length === 0
      ) {
        continue;
      }

      kinds.add(merchandise.product.productType);
      lineIds.add(line.id);
    }

    let percentage = 0;

    for (const tier of config.tiers) {
      if (kinds.size >= tier.minimumKinds) {
        percentage = tier.percentage;
      }
    }

    if (percentage === 0 || lineIds.size === 0) {
      return null;
    }

    return {
      percentage,
      kinds: kinds.size,
      lineIds: [...lineIds],
    };
  } catch {
    return null;
  }
}
