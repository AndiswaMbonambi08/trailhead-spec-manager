import test from "node:test";
import assert from "node:assert/strict";
import { missingSpecs } from "./spec-presence.ts";

const complete = {
  weight: { value: 420, unit: "grams" },
  rating: "Example rating",
  materials: ["Nylon"],
};

test("all three present means complete", () => {
  assert.deepEqual(missingSpecs(complete), []);
});

test("all absent means three missing specs", () => {
  assert.deepEqual(
    missingSpecs({ weight: null, rating: null, materials: null }),
    ["weight", "waterproof_rating", "materials"],
  );
});

test("reports each missing field independently", () => {
  assert.deepEqual(
    missingSpecs({ ...complete, weight: null }), ["weight"],
  );
  assert.deepEqual(
    missingSpecs({ ...complete, rating: null }), ["waterproof_rating"],
  );
  assert.deepEqual(
    missingSpecs({ ...complete, materials: null }), ["materials"],
  );
});

test("blank text and an empty list count as missing", () => {
  assert.deepEqual(
    missingSpecs({ ...complete, rating: "  ", materials: [] }),
    ["waterproof_rating", "materials"],
  );
});

test("presence is separate from weight validation", () => {
  assert.deepEqual(
    missingSpecs({
      ...complete,
      weight: { value: 0, unit: "grams" },
    }),
    [],
  );
});

test("a nonempty materials list is present without filtering its entries", () => {
  assert.deepEqual(
    missingSpecs({ ...complete, materials: [""] }),
    [],
  );
});