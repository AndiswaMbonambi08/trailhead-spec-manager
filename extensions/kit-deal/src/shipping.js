import { validateConfiguration } from "./configuration.js";

const GRAMS_PER_UNIT = Object.freeze({
  GRAMS: 1,
  KILOGRAMS: 1000,
  OUNCES: 28.349523125,
  POUNDS: 453.59237,
});

function moneyToNumber(amount) {
  if (
    typeof amount !== "string" ||
    !/^\d+(?:\.\d+)?$/.test(amount)
  ) {
    return null;
  }

  const value = Number(amount);
  return Number.isFinite(value) ? value : null;
}

/**
 * Return qualifying shipping option handles, or null.
 * Unknown physical weight never becomes zero.
 */
export function evaluateShipping(input) {
  try {
    const config = validateConfiguration(
      input?.discount?.metafield?.jsonValue,
    );

    if (
      !config ||
      !Array.isArray(input?.discount?.discountClasses) ||
      !input.discount.discountClasses.includes("SHIPPING") ||
      !Array.isArray(input?.cart?.lines) ||
      input.cart.lines.length === 0 ||
      !Array.isArray(input.cart.deliveryGroups)
    ) {
      return null;
    }

    let subtotal = 0;
    let weightGrams = 0;
    let hasPhysicalItems = false;

    for (const line of input.cart.lines) {
      const variant = line?.merchandise;

      if (
        variant?.__typename !== "ProductVariant" ||
        typeof variant.product?.isGiftCard !== "boolean"
      ) {
        return null;
      }

      if (variant.product.isGiftCard) {
        continue;
      }

      const amount = moneyToNumber(line.cost?.subtotalAmount?.amount);

      if (
        amount === null ||
        line.cost.subtotalAmount.currencyCode !==
          config.shipping.currencyCode
      ) {
        return null;
      }

      subtotal += amount;

      if (typeof variant.requiresShipping !== "boolean") {
        return null;
      }

      if (!variant.requiresShipping) {
        continue;
      }

      hasPhysicalItems = true;

      if (
        !Number.isSafeInteger(line.quantity) ||
        line.quantity <= 0 ||
        typeof variant.weight !== "number" ||
        !Number.isFinite(variant.weight) ||
        variant.weight < 0 ||
        !Object.hasOwn(GRAMS_PER_UNIT, variant.weightUnit)
      ) {
        return null;
      }

      weightGrams +=
        variant.weight *
        GRAMS_PER_UNIT[variant.weightUnit] *
        line.quantity;
    }

    if (
      !hasPhysicalItems ||
      !Number.isFinite(subtotal) ||
      !Number.isFinite(weightGrams) ||
      subtotal < config.shipping.minimumSubtotal ||
      weightGrams > config.shipping.maximumWeightGrams
    ) {
      return null;
    }

    const handles = new Set();

    for (const group of input.cart.deliveryGroups) {
      if (!Array.isArray(group?.deliveryOptions)) {
        continue;
      }

      for (const option of group.deliveryOptions) {
        if (
          option?.deliveryMethodType === "SHIPPING" &&
          typeof option.handle === "string" &&
          option.handle.length > 0
        ) {
          handles.add(option.handle);
        }
      }
    }

    if (handles.size === 0) {
      return null;
    }

    return {
      optionHandles: [...handles],
      subtotal,
      weightGrams,
    };
  } catch {
    return null;
  }
}
