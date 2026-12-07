import test from "node:test";
import assert from "node:assert/strict";
import type { GraphqlAdmin } from "./definition-setup.ts";
import {
  executeSave,
  mapUserErrors,
  planSave,
  type SaveInput,
} from "./save-specs.ts";

const ownerId = "gid://shopify/Product/123";

function input(overrides: Partial<SaveInput> = {}): SaveInput {
  return {
    ownerId,
    values: {
      weight: { value: 420, unit: "grams" },
      rating: "Fixture A",
      materials: ["Nylon", "Merino wool"],
    },
    present: { weight: false, waterproof_rating: false, materials: false },
    keepRating: false,
    ...overrides,
  };
}

test("non-empty values go into one set list with server-fixed identity", () => {
  const plan = planSave(input());
  assert.equal(plan.remove.length, 0);
  assert.deepEqual(plan.set, [
    {
      ownerId,
      namespace: "custom",
      key: "weight",
      type: "weight",
      value: '{"value":420,"unit":"GRAMS"}',
    },
    {
      ownerId,
      namespace: "custom",
      key: "waterproof_rating",
      type: "single_line_text_field",
      value: "Fixture A",
    },
    {
      ownerId,
      namespace: "custom",
      key: "materials",
      type: "list.single_line_text_field",
      value: '["Nylon","Merino wool"]',
    },
  ]);
});

test("weight units are stored in Shopify's upper-case form", () => {
  const plan = planSave(
    input({ values: { weight: { value: 2, unit: "kilograms" }, rating: null, materials: null } }),
  );
  assert.equal(plan.set[0].value, '{"value":2,"unit":"KILOGRAMS"}');
});

test("cleared fields that exist are removed, never set blank", () => {
  const plan = planSave(
    input({
      values: { weight: null, rating: null, materials: null },
      present: { weight: true, waterproof_rating: true, materials: true },
    }),
  );
  assert.equal(plan.set.length, 0);
  assert.deepEqual(
    plan.remove.map((item) => item.key),
    ["weight", "waterproof_rating", "materials"],
  );
});

test("cleared fields that do not exist cause no calls", () => {
  const plan = planSave(
    input({ values: { weight: null, rating: null, materials: null } }),
  );
  assert.deepEqual(plan, { set: [], remove: [] });
});

test("an untouched outdated rating is neither set nor removed", () => {
  const plan = planSave(
    input({
      values: { weight: { value: 1, unit: "grams" }, rating: null, materials: ["x"] },
      present: { weight: true, waterproof_rating: true, materials: true },
      keepRating: true,
    }),
  );
  assert.equal(plan.remove.some((item) => item.key === "waterproof_rating"), false);
  assert.equal(plan.set.some((item) => item.key === "waterproof_rating"), false);
});

test("choosing 'No rating' for an outdated rating does remove it", () => {
  const plan = planSave(
    input({
      values: { weight: null, rating: null, materials: null },
      present: { weight: false, waterproof_rating: true, materials: false },
      keepRating: false,
    }),
  );
  assert.deepEqual(plan.remove.map((item) => item.key), ["waterproof_rating"]);
});

test("user errors map to fields by element index or field path", () => {
  const keys = ["weight", "waterproof_rating", "materials"] as const;
  assert.deepEqual(
    mapUserErrors(
      [
        { elementIndex: 1, message: "Not a valid choice", field: ["metafields", "1", "value"] },
        { field: ["metafields", "2", "value"], message: "Bad list" },
        { message: "Something general" },
      ],
      [...keys],
    ),
    { rating: "Not a valid choice", materials: "Bad list", form: "Something general" },
  );
});

type Reply = unknown;

function scriptedAdmin(replies: Reply[]) {
  const calls: { query: string; variables?: Record<string, unknown> }[] = [];
  const admin: GraphqlAdmin = {
    async graphql(query, options) {
      calls.push({ query, variables: options?.variables });
      const reply = replies.shift();
      if (reply instanceof Error) throw reply;
      return { json: async () => reply };
    },
  };
  return { admin, calls };
}

const setOk = { data: { metafieldsSet: { metafields: [{ key: "weight" }], userErrors: [] } } };
const deleteOk = {
  data: { metafieldsDelete: { deletedMetafields: [{ key: "materials" }], userErrors: [] } },
};

test("set only: exactly one metafieldsSet call, values sent as variables", async () => {
  const { admin, calls } = scriptedAdmin([setOk]);
  const plan = planSave(input());
  const result = await executeSave(admin, plan);

  assert.deepEqual(result, { ok: true });
  assert.equal(calls.length, 1);
  assert.match(calls[0].query, /metafieldsSet/);
  assert.deepEqual(calls[0].variables?.metafields, plan.set);
  // Submitted text is never interpolated into the query itself.
  assert.equal(calls[0].query.includes("Merino"), false);
  assert.equal(calls[0].query.includes("Fixture A"), false);
});

test("set plus delete: one set call then one delete call", async () => {
  const { admin, calls } = scriptedAdmin([setOk, deleteOk]);
  const plan = planSave(
    input({
      values: { weight: { value: 1, unit: "grams" }, rating: null, materials: null },
      present: { weight: false, waterproof_rating: false, materials: true },
    }),
  );
  const result = await executeSave(admin, plan);

  assert.deepEqual(result, { ok: true });
  assert.equal(calls.length, 2);
  assert.match(calls[0].query, /metafieldsSet/);
  assert.match(calls[1].query, /metafieldsDelete/);
});

test("delete only makes no set call", async () => {
  const { admin, calls } = scriptedAdmin([deleteOk]);
  const plan = planSave(
    input({
      values: { weight: null, rating: null, materials: null },
      present: { weight: false, waterproof_rating: false, materials: true },
    }),
  );
  const result = await executeSave(admin, plan);
  assert.deepEqual(result, { ok: true });
  assert.equal(calls.length, 1);
  assert.match(calls[0].query, /metafieldsDelete/);
});

test("an empty plan makes no calls", async () => {
  const { admin, calls } = scriptedAdmin([]);
  const result = await executeSave(admin, { set: [], remove: [] });
  assert.deepEqual(result, { ok: true });
  assert.equal(calls.length, 0);
});

test("a set refusal maps to the field and the delete is never attempted", async () => {
  const { admin, calls } = scriptedAdmin([
    {
      data: {
        metafieldsSet: {
          userErrors: [
            { field: ["metafields", "0", "value"], elementIndex: 0, message: "Too heavy" },
          ],
        },
      },
    },
  ]);
  const plan = planSave(
    input({
      values: { weight: { value: 1, unit: "grams" }, rating: null, materials: null },
      present: { weight: false, waterproof_rating: false, materials: true },
    }),
  );
  const result = await executeSave(admin, plan);

  assert.equal(calls.length, 1);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.partial, false);
    assert.equal(result.errors.weightValue, "Too heavy");
  }
});

test("a delete failure after a successful set is reported as partial", async () => {
  const { admin } = scriptedAdmin([
    setOk,
    { data: { metafieldsDelete: { userErrors: [{ field: ["metafields", "0"], message: "Nope" }] } } },
  ]);
  const plan = planSave(
    input({
      values: { weight: { value: 1, unit: "grams" }, rating: null, materials: null },
      present: { weight: false, waterproof_rating: false, materials: true },
    }),
  );
  const result = await executeSave(admin, plan);

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.partial, true);
    assert.match(result.errors.form, /Some changes were saved/);
    assert.equal(result.errors.materials, "Nope");
  }
});

test("a thrown error during delete after a set is partial, not success", async () => {
  const { admin } = scriptedAdmin([setOk, new Error("network down")]);
  const plan = planSave(
    input({
      values: { weight: { value: 1, unit: "grams" }, rating: null, materials: null },
      present: { weight: false, waterproof_rating: false, materials: true },
    }),
  );
  const result = await executeSave(admin, plan);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.partial, true);
});

test("GraphQL errors on the set are a failure with no partial write", async () => {
  const { admin } = scriptedAdmin([{ errors: [{ message: "boom" }] }]);
  const result = await executeSave(admin, planSave(input()));
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.partial, false);
    assert.ok(result.errors.form);
  }
});