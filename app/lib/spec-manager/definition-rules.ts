type Validation = { name: string; value: string };

const gramsPerUnit: Record<string, number> = {
  GRAMS: 1,
  KILOGRAMS: 1000,
  OUNCES: 28.349523125,
  POUNDS: 453.59237,
};

function validationValue(validations: Validation[], name: string): string {
  const matches = validations.filter((item) => item.name === name);
  if (matches.length !== 1) {
    throw new Error(`Expected exactly one ${name} validation.`);
  }
  return matches[0].value;
}

function weightBound(raw: string): number {
  const parsed: unknown = JSON.parse(raw);

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid weight bound.");
  }

  const { value, unit } = parsed as Record<string, unknown>;

  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value <= 0 ||
    typeof unit !== "string" ||
    !Object.hasOwn(gramsPerUnit, unit)
  ) {
    throw new Error("Invalid weight bound.");
  }

  const grams = value * gramsPerUnit[unit];
  if (!Number.isFinite(grams)) {
    throw new Error("Weight bound overflow.");
  }

  return grams;
}

export function definitionRules(
  weightValidations: Validation[],
  ratingValidations: Validation[],
) {
  const choices: unknown = JSON.parse(
    validationValue(ratingValidations, "choices"),
  );

  if (
    !Array.isArray(choices) ||
    choices.length === 0 ||
    !choices.every(
      (choice) => typeof choice === "string" && choice.trim().length > 0,
    ) ||
    new Set(choices).size !== choices.length
  ) {
    throw new Error("The rating definition needs distinct, nonblank choices.");
  }

  const minGrams = weightBound(validationValue(weightValidations, "min"));
  const maxGrams = weightBound(validationValue(weightValidations, "max"));

  if (minGrams > maxGrams) {
    throw new Error("Weight minimum exceeds maximum.");
  }

  return {
    ratingChoices: choices as string[],
    minGrams,
    maxGrams,
    // Application limits, not claimed to be Shopify definition limits.
    maxMaterials: 20,
    maxMaterialLength: 100,
  };
}