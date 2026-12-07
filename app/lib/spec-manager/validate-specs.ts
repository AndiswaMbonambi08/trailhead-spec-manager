export type Constraints = {
  ratingChoices: readonly string[];
  minGrams: number;
  maxGrams: number;
  maxMaterials: number;
  maxMaterialLength: number;
};

const gramsPerUnit = {
  grams: 1,
  kilograms: 1000,
  ounces: 28.349523125,
  pounds: 453.59237,
} as const;

type WeightUnit = keyof typeof gramsPerUnit;

export function validateSpecs(form: FormData, rules: Constraints) {
  const errors: Record<string, string> = {};
  const allowed = new Set([
    "weightValue", "weightUnit", "rating", "materials",
  ]);

  for (const key of form.keys()) {
    if (!allowed.has(key)) {
      errors.form = "The form contains an unexpected field.";
    }
  }

  function scalar(name: string): string {
    const entries = form.getAll(name);

    if (entries.length > 1) {
      errors[name] = "Send this field only once.";
    }

    if (entries.some((entry) => typeof entry !== "string")) {
      errors[name] = "Text is required.";
    }

    return typeof entries[0] === "string" ? entries[0] : "";
  }

  const weightText = scalar("weightValue").trim();
  const unitText = scalar("weightUnit").trim();
  const rating = scalar("rating").trim();

  let weight: { value: number; unit: WeightUnit } | null = null;

  if (unitText && !Object.hasOwn(gramsPerUnit, unitText)) {
    errors.weightUnit = "Choose a supported weight unit.";
  }

  if (weightText) {
    const numericPattern = /^(?:\d+(?:\.\d*)?|\.\d+)$/;
    const value = Number(weightText);

    if (
      !numericPattern.test(weightText) ||
      !Number.isFinite(value) ||
      value <= 0
    ) {
      errors.weightValue = "Enter a positive, finite weight.";
    }

    if (!unitText) {
      errors.weightUnit = "Choose a weight unit.";
    }

    if (!errors.weightValue && !errors.weightUnit) {
      const unit = unitText as WeightUnit;
      const grams = value * gramsPerUnit[unit];

      if (
        !Number.isFinite(grams) ||
        grams < rules.minGrams ||
        grams > rules.maxGrams
      ) {
        errors.weightValue = "Weight is outside the allowed range.";
      } else {
        weight = { value, unit };
      }
    }
  }

  if (rating && !rules.ratingChoices.includes(rating)) {
    errors.rating = "Choose a rating from the current definition.";
  }

  const materialEntries = form.getAll("materials");
  const materials: string[] = [];
  const seen = new Set<string>();

  if (materialEntries.some((entry) => typeof entry !== "string")) {
    errors.materials = "Each material must be text.";
  }

  // Bound submitted entries, including blanks and duplicates.
  if (materialEntries.length > rules.maxMaterials) {
    errors.materials = `Send at most ${rules.maxMaterials} material entries.`;
  }

  for (const entry of materialEntries) {
    if (typeof entry !== "string") continue;

    const material = entry.trim();
    if (!material) continue;

    if (Array.from(material).length > rules.maxMaterialLength) {
      errors.materials =
        `Each material must have at most ${rules.maxMaterialLength} characters.`;
    }

    if (!seen.has(material)) {
      seen.add(material);
      materials.push(material);
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false as const, errors };
  }

  return {
    ok: true as const,
    values: {
      weight,
      rating: rating || null,
      materials: materials.length ? materials : null,
    },
  };
}