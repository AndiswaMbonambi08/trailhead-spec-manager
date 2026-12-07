import test from "node:test";
import assert from "node:assert/strict";
import { definitionRules } from "./definition-rules.ts";

const weights = [
  { name: "min", value: '{"value":1,"unit":"GRAMS"}' },
  { name: "max", value: '{"value":50,"unit":"KILOGRAMS"}' },
];

function ratings(choices: unknown) {
  return [{ name: "choices", value: JSON.stringify(choices) }];
}

test("converts definition bounds to grams", () => {
  const result = definitionRules(weights, ratings(["Fixture A"]));
  assert.equal(result.minGrams, 1);
  assert.equal(result.maxGrams, 50000);
});

test("returns current choices without a hard-coded rating list", () => {
  assert.deepEqual(
    definitionRules(weights, ratings(["Changed choice"])).ratingChoices,
    ["Changed choice"],
  );
});

test("rejects missing or duplicate required validations", () => {
  assert.throws(() => definitionRules([], ratings(["A"])));
  assert.throws(() => definitionRules(weights, []));
  assert.throws(() => definitionRules([...weights, weights[0]], ratings(["A"])));
});

test("rejects malformed choice data", () => {
  for (const choices of [[], [""], ["  "], ["A", "A"], [5], "A"]) {
    assert.throws(() => definitionRules(weights, ratings(choices)));
  }
  assert.throws(() =>
    definitionRules(weights, [{ name: "choices", value: "broken JSON" }]),
  );
});

test("rejects malformed bounds and unknown units", () => {
  for (const value of [
    "broken JSON",
    "null",
    '{"value":0,"unit":"GRAMS"}',
    '{"value":-1,"unit":"GRAMS"}',
    '{"value":"1","unit":"GRAMS"}',
    '{"value":1,"unit":"STONES"}',
    '{"value":1,"unit":"constructor"}',
  ]) {
    assert.throws(() =>
      definitionRules(
        [{ name: "min", value }, weights[1]],
        ratings(["A"]),
      ),
    );
  }
});

test("rejects reversed bounds", () => {
  assert.throws(() =>
    definitionRules(
      [
        { name: "min", value: '{"value":60,"unit":"KILOGRAMS"}' },
        weights[1],
      ],
      ratings(["A"]),
    ),
  );
});