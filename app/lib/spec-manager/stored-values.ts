export type WeightUnit = "grams" | "kilograms" | "ounces" | "pounds";

const weightUnits: readonly WeightUnit[] = [
  "grams",
  "kilograms",
  "ounces",
  "pounds",
];

export const weightUnitSymbol: Record<WeightUnit, string> = {
  grams: "g",
  kilograms: "kg",
  ounces: "oz",
  pounds: "lb",
};

export type Decoded<T> =
  | { status: "absent" }
  | { status: "malformed" }
  | { status: "ok"; value: T };

function isBlank(raw: string | null | undefined): boolean {
  return raw === null || raw === undefined || raw.trim() === "";
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

// Shopify stores weight units in upper case (for example GRAMS).
// The app works with lower-case units internally.
export function decodeWeight(
  raw: string | null | undefined,
): Decoded<{ value: number; unit: WeightUnit }> {
  if (raw === null || raw === undefined || isBlank(raw)) {
    return { status: "absent" };
  }

  const parsed = parseJson(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { status: "malformed" };
  }

  const { value, unit } = parsed as Record<string, unknown>;
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    typeof unit !== "string"
  ) {
    return { status: "malformed" };
  }

  const normalised = unit.toLowerCase();
  if (!weightUnits.includes(normalised as WeightUnit)) {
    return { status: "malformed" };
  }

  return { status: "ok", value: { value, unit: normalised as WeightUnit } };
}

export function decodeMaterials(
  raw: string | null | undefined,
): Decoded<string[]> {
  if (raw === null || raw === undefined || isBlank(raw)) {
    return { status: "absent" };
  }

  const parsed = parseJson(raw);
  if (
    !Array.isArray(parsed) ||
    !parsed.every((entry) => typeof entry === "string")
  ) {
    return { status: "malformed" };
  }

  return { status: "ok", value: parsed as string[] };
}

// An existing rating that is no longer one of the definition's choices is
// "outdated". It is different from an absent rating.
export type RatingState = "absent" | "current" | "outdated";

export function ratingState(
  raw: string | null | undefined,
  choices: readonly string[],
): RatingState {
  if (raw === null || raw === undefined || raw.trim() === "") return "absent";
  return choices.includes(raw) ? "current" : "outdated";
}

// Mirrors the Assignment 13.3 Liquid checks:
//   weight.value != blank, rating.value != blank, materials.value != blank.
// Presence is judged on the stored value, not on whether the app can decode it.
// An empty list is blank in Liquid; a malformed non-blank value is not.
// custom.size_chart is deliberately not part of completeness.
export function missingSpecsFromRaw(raw: {
  weight: string | null | undefined;
  rating: string | null | undefined;
  materials: string | null | undefined;
}): string[] {
  const missing: string[] = [];

  if (isBlank(raw.weight)) missing.push("weight");
  if (isBlank(raw.rating)) missing.push("waterproof_rating");

  if (isBlank(raw.materials)) {
    missing.push("materials");
  } else {
    const parsed = parseJson(raw.materials as string);
    if (Array.isArray(parsed) && parsed.length === 0) {
      missing.push("materials");
    }
  }

  return missing;
}