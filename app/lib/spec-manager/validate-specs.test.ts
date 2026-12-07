import test from "node:test";
import assert from "node:assert/strict";
import { validateSpecs } from "./validate-specs.ts";

// Test fixtures only. The app must obtain real choices from Shopify.
const rules = {
  ratingChoices: ["Fixture A", "Fixture B"],
  minGrams: 1,
  maxGrams: 50000,
  maxMaterials: 20,
  maxMaterialLength: 100,
};

function form(overrides: Record<string, string> = {}) {
  const result = new FormData();
  const fields = {
    weightValue: "420",
    weightUnit: "grams",
    rating: "Fixture A",
    ...overrides,
  };
  for (const [key, value] of Object.entries(fields)) {
    result.set(key, value);
  }
  result.append("materials", " Nylon ");
  result.append("materials", "");
  result.append("materials", "Nylon");
  return result;
}

test("accepts valid input and normalises materials", () => {
  const result = validateSpecs(form(), rules);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.deepEqual(result.values.materials, ["Nylon"]);
  assert.deepEqual(result.values.weight, { value: 420, unit: "grams" });
});

for (const value of ["-60", "0", "NaN", "Infinity", "abc", "0x10"]) {
  test(`rejects invalid weight: ${value}`, () => {
    const result = validateSpecs(form({ weightValue: value }), rules);
    assert.equal(result.ok, false);
    if (!result.ok) assert.ok(result.errors.weightValue);
  });
}

test("rejects missing or unknown weight units", () => {
  for (const weightUnit of ["", "stones"]) {
    assert.equal(validateSpecs(form({ weightUnit }), rules).ok, false);
  }
});

test("checks definition bounds across units, including boundaries", () => {
  for (const [weightValue, weightUnit] of [
    ["1", "grams"], ["50", "kilograms"],
  ]) {
    assert.equal(
      validateSpecs(form({ weightValue, weightUnit }), rules).ok,
      true,
    );
  }
  for (const weightValue of ["0.0005", "50.001"]) {
    assert.equal(
      validateSpecs(form({ weightValue, weightUnit: "kilograms" }), rules).ok,
      false,
    );
  }
});

test("rejects a rating that is not a current choice", () => {
  const result = validateSpecs(form({ rating: "Not a choice" }), rules);
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.errors.rating);
});

test("follows changed choices without changing validator code", () => {
  const changed = { ...rules, ratingChoices: ["Fixture C"] };
  assert.equal(validateSpecs(form(), changed).ok, false);
  assert.equal(
    validateSpecs(form({ rating: "Fixture C" }), changed).ok,
    true,
  );
});

test("empty fields represent removal, not zero or blank storage", () => {
  const input = form({ weightValue: "", rating: "" });
  input.delete("materials");
  const result = validateSpecs(input, rules);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.deepEqual(result.values, {
    weight: null, rating: null, materials: null,
  });
});

test("rejects unexpected fields and duplicate scalar fields", () => {
  const unexpected = form();
  unexpected.set("namespace", "forged");
  assert.equal(validateSpecs(unexpected, rules).ok, false);

  const duplicate = form();
  duplicate.append("weightValue", "900");
  assert.equal(validateSpecs(duplicate, rules).ok, false);
});

test("rejects files where text is required", () => {
  const input = form();
  input.set("rating", new Blob(["forged"]), "rating.txt");
  assert.equal(validateSpecs(input, rules).ok, false);
});

test("enforces material length and submitted-entry limits", () => {
  const long = form();
  long.append("materials", "x".repeat(101));
  assert.equal(validateSpecs(long, rules).ok, false);

  const many = form();
  for (let i = 0; i < 21; i++) many.append("materials", `M${i}`);
  assert.equal(validateSpecs(many, rules).ok, false);
});