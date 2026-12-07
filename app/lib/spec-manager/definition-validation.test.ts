import test from "node:test";
import assert from "node:assert/strict";
import { definitionRules } from "./definition-rules.ts";
import { validateSpecs } from "./validate-specs.ts";

const weightValidations = [
  { name: "min", value: '{"value":1,"unit":"GRAMS"}' },
  { name: "max", value: '{"value":50,"unit":"KILOGRAMS"}' },
];

function rulesFor(choices: string[]) {
  return definitionRules(weightValidations, [
    { name: "choices", value: JSON.stringify(choices) },
  ]);
}

function submission(rating: string, weight = "420", unit = "grams") {
  const form = new FormData();
  form.set("weightValue", weight);
  form.set("weightUnit", unit);
  form.set("rating", rating);
  form.append("materials", "Nylon");
  return form;
}

test("definition changes flow through to server validation", () => {
  const original = rulesFor(["Fixture A"]);
  const changed = rulesFor(["Fixture B"]);

  assert.equal(validateSpecs(submission("Fixture A"), original).ok, true);
  assert.equal(validateSpecs(submission("Fixture A"), changed).ok, false);
  assert.equal(validateSpecs(submission("Fixture B"), changed).ok, true);
});

test("parsed definition bounds govern the submitted weight", () => {
  const rules = rulesFor(["Fixture A"]);

  assert.equal(
    validateSpecs(submission("Fixture A", "50", "kilograms"), rules).ok,
    true,
  );

  const result = validateSpecs(
    submission("Fixture A", "50.001", "kilograms"),
    rules,
  );

  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.errors.weightValue);
});

test("invalid input is rejected without rewriting the submitted form", () => {
  const input = submission("Unlisted rating", "-60");
  input.append("materials", "  Cotton  ");

  const result = validateSpecs(input, rulesFor(["Fixture A"]));

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.errors.weightValue);
    assert.ok(result.errors.rating);
  }

  assert.equal(input.get("weightValue"), "-60");
  assert.equal(input.get("rating"), "Unlisted rating");
  assert.deepEqual(input.getAll("materials"), ["Nylon", "  Cotton  "]);
});