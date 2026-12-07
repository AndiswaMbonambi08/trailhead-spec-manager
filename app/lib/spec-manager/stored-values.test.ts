import test from "node:test";
import assert from "node:assert/strict";
import {
  decodeMaterials,
  decodeWeight,
  missingSpecsFromRaw,
  ratingState,
} from "./stored-values.ts";

test("decodes uppercase stored weight units", () => {
  assert.deepEqual(decodeWeight('{"value":420.0,"unit":"GRAMS"}'), {
    status: "ok",
    value: { value: 420, unit: "grams" },
  });
  assert.deepEqual(decodeWeight('{"value":1.5,"unit":"KILOGRAMS"}'), {
    status: "ok",
    value: { value: 1.5, unit: "kilograms" },
  });
});

test("still decodes lower-case units", () => {
  const result = decodeWeight('{"value":3,"unit":"ounces"}');
  assert.equal(result.status, "ok");
});

test("missing or blank weight is absent, not malformed", () => {
  assert.deepEqual(decodeWeight(null), { status: "absent" });
  assert.deepEqual(decodeWeight(undefined), { status: "absent" });
  assert.deepEqual(decodeWeight("   "), { status: "absent" });
});

test("malformed weight is reported as malformed", () => {
  for (const raw of [
    "not json",
    "{",
    "null",
    "[]",
    "42",
    '{"value":"420","unit":"GRAMS"}',
    '{"value":420}',
    '{"value":420,"unit":"STONES"}',
    '{"value":1e999,"unit":"GRAMS"}',
  ]) {
    assert.deepEqual(decodeWeight(raw), { status: "malformed" }, raw);
  }
});

test("decodes materials lists", () => {
  assert.deepEqual(decodeMaterials('["Nylon","Merino wool"]'), {
    status: "ok",
    value: ["Nylon", "Merino wool"],
  });
  assert.deepEqual(decodeMaterials("[]"), { status: "ok", value: [] });
});

test("missing materials are absent and malformed materials are flagged", () => {
  assert.deepEqual(decodeMaterials(null), { status: "absent" });
  assert.deepEqual(decodeMaterials(""), { status: "absent" });
  for (const raw of ["oops", "{}", '["a",1]', '"Nylon"', "null"]) {
    assert.deepEqual(decodeMaterials(raw), { status: "malformed" }, raw);
  }
});

test("an outdated rating is not the same as an absent rating", () => {
  const choices = ["Not waterproof", "Waterproof 10 000 mm"];
  assert.equal(ratingState(null, choices), "absent");
  assert.equal(ratingState("", choices), "absent");
  assert.equal(ratingState("  ", choices), "absent");
  assert.equal(ratingState("Not waterproof", choices), "current");
  assert.equal(ratingState("10,000 mm", choices), "outdated");
});

test("complete specs match the Liquid presence rules", () => {
  assert.deepEqual(
    missingSpecsFromRaw({
      weight: '{"value":420,"unit":"GRAMS"}',
      rating: "Not waterproof",
      materials: '["Nylon"]',
    }),
    [],
  );
});

test("an outdated rating counts as present, as in the theme", () => {
  assert.deepEqual(
    missingSpecsFromRaw({
      weight: '{"value":420,"unit":"GRAMS"}',
      rating: "10,000 mm",
      materials: '["Nylon"]',
    }),
    [],
  );
});

test("absent, blank and empty values are missing", () => {
  assert.deepEqual(
    missingSpecsFromRaw({ weight: null, rating: null, materials: null }),
    ["weight", "waterproof_rating", "materials"],
  );
  assert.deepEqual(
    missingSpecsFromRaw({ weight: "", rating: "  ", materials: "[]" }),
    ["weight", "waterproof_rating", "materials"],
  );
});

test("malformed but non-blank values are not treated as absent", () => {
  assert.deepEqual(
    missingSpecsFromRaw({
      weight: "garbage",
      rating: "x",
      materials: "garbage",
    }),
    [],
  );
});

test("size chart plays no part in completeness", () => {
  const result = missingSpecsFromRaw({
    weight: '{"value":1,"unit":"GRAMS"}',
    rating: "x",
    materials: '["a"]',
  });
  assert.equal(result.includes("size_chart"), false);
});