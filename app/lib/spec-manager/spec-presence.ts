export type SpecValues = {
  weight: { value: number; unit: string } | null;
  rating: string | null;
  materials: readonly string[] | null;
};

// Accept decoded, correctly typed metafield values.
// Validation is separate: this mirrors presence, not permitted ranges.
export function missingSpecs(specs: SpecValues): string[] {
  const missing: string[] = [];

  if (specs.weight === null) missing.push("weight");

  if (specs.rating === null || specs.rating.trim() === "") {
    missing.push("waterproof_rating");
  }

  if (specs.materials === null || specs.materials.length === 0) {
    missing.push("materials");
  }

  return missing;
}