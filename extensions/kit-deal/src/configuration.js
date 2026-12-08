function exactKeys(value, keys) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  );
}

function nonNegativeNumber(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

/**
 * Validate parsed JSON or a raw JSON string.
 * Invalid settings disable the promotion, without throwing.
 */
export function validateConfiguration(raw) {
  try {
    const config = typeof raw === "string" ? JSON.parse(raw) : raw;

    if (!exactKeys(config, ["mainGearTypes", "tiers", "shipping"])) {
      return null;
    }

    const { mainGearTypes, tiers, shipping } = config;

    if (
      !Array.isArray(mainGearTypes) ||
      mainGearTypes.length === 0 ||
      !mainGearTypes.every(
        (type) =>
          typeof type === "string" &&
          type.length > 0 &&
          type === type.trim(),
      ) ||
      new Set(mainGearTypes).size !== mainGearTypes.length
    ) {
      return null;
    }

    if (!Array.isArray(tiers) || tiers.length === 0) {
      return null;
    }

    let previousMinimum = 0;
    let previousPercentage = 0;

    for (const tier of tiers) {
      if (
        !exactKeys(tier, ["minimumKinds", "percentage"]) ||
        !Number.isInteger(tier.minimumKinds) ||
        tier.minimumKinds <= previousMinimum ||
        tier.minimumKinds > mainGearTypes.length ||
        !nonNegativeNumber(tier.percentage) ||
        tier.percentage > 100 ||
        tier.percentage < previousPercentage
      ) {
        return null;
      }

      previousMinimum = tier.minimumKinds;
      previousPercentage = tier.percentage;
    }

    if (
      !exactKeys(shipping, [
        "minimumSubtotal",
        "maximumWeightGrams",
        "currencyCode",
      ]) ||
      !nonNegativeNumber(shipping.minimumSubtotal) ||
      !nonNegativeNumber(shipping.maximumWeightGrams) ||
      typeof shipping.currencyCode !== "string" ||
      !/^[A-Z]{3}$/.test(shipping.currencyCode)
    ) {
      return null;
    }

    return {
      mainGearTypes: [...mainGearTypes],
      tiers: tiers.map(({ minimumKinds, percentage }) => ({
        minimumKinds,
        percentage,
      })),
      shipping: { ...shipping },
    };
  } catch {
    return null;
  }
}
