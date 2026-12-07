import test from "node:test";
import assert from "node:assert/strict";
import {
  assessDefinitions,
  ensureDefinitions,
  readSetup,
  type GraphqlAdmin,
} from "./definition-setup.ts";

type Node = { type: { name: string }; validations: { name: string; value: string }[] };

const weightNode: Node = {
  type: { name: "weight" },
  validations: [
    { name: "min", value: '{"value":1.0,"unit":"GRAMS"}' },
    { name: "max", value: '{"value":50.0,"unit":"KILOGRAMS"}' },
  ],
};
const ratingNode: Node = {
  type: { name: "single_line_text_field" },
  validations: [{ name: "choices", value: '["Fixture A","Fixture B"]' }],
};
const materialsNode: Node = {
  type: { name: "list.single_line_text_field" },
  validations: [],
};

type Store = { weight?: Node; rating?: Node; materials?: Node };

function readBody(store: Store) {
  return {
    data: {
      weight: { nodes: store.weight ? [store.weight] : [] },
      rating: { nodes: store.rating ? [store.rating] : [] },
      materials: { nodes: store.materials ? [store.materials] : [] },
    },
  };
}

const keyToAlias: Record<string, keyof Store> = {
  weight: "weight",
  waterproof_rating: "rating",
  materials: "materials",
};

// Fake Shopify: reads return the store; creates add to it.
function fakeAdmin(
  store: Store,
  options: {
    createReply?: (key: string) => unknown;
    readReply?: () => unknown;
  } = {},
) {
  const calls: { query: string; variables?: Record<string, unknown> }[] = [];
  const admin: GraphqlAdmin = {
    async graphql(query, opts) {
      calls.push({ query, variables: opts?.variables });
      if (query.includes("metafieldDefinitionCreate")) {
        const definition = opts?.variables?.definition as {
          key: string;
          type: string;
          validations: { name: string; value: string }[];
        };
        if (options.createReply) {
          const reply = options.createReply(definition.key);
          if (reply) return { json: async () => reply };
        }
        store[keyToAlias[definition.key]] = {
          type: { name: definition.type },
          validations: definition.validations,
        };
        return {
          json: async () => ({
            data: {
              metafieldDefinitionCreate: {
                createdDefinition: { id: "gid://shopify/MetafieldDefinition/1" },
                userErrors: [],
              },
            },
          }),
        };
      }
      if (options.readReply) {
        const reply = options.readReply();
        if (reply) return { json: async () => reply };
      }
      return { json: async () => readBody(store) };
    },
  };
  return { admin, calls };
}

const creates = <T extends { query: string }>(calls: T[]) =>
  calls.filter((call) => call.query.includes("metafieldDefinitionCreate"));

test("creates all three missing definitions from the reference", async () => {
  const store: Store = {};
  const { admin, calls } = fakeAdmin(store);
  const result = await ensureDefinitions(admin, "shop-a");

  assert.equal(result.ok, true);
  assert.equal(creates(calls).length, 3);

  const sent = creates(calls).map(
    (call) =>
      call.variables?.definition as Record<string, unknown> & {
        key: string;
        validations: { name: string; value: string }[];
      },
  );
  const byKey = Object.fromEntries(sent.map((item) => [item.key, item]));

  assert.equal(byKey.weight.type, "weight");
  assert.equal(byKey.weight.name, "Weight");
  assert.equal(byKey.weight.ownerType, "PRODUCT");
  assert.equal(byKey.weight.namespace, "custom");
  assert.deepEqual(byKey.weight.access, { storefront: "PUBLIC_READ" });
  assert.deepEqual(byKey.weight.validations, [
    { name: "min", value: '{"value":1.0,"unit":"GRAMS"}' },
    { name: "max", value: '{"value":50.0,"unit":"KILOGRAMS"}' },
  ]);

  assert.equal(byKey.waterproof_rating.type, "single_line_text_field");
  assert.equal(byKey.waterproof_rating.validations.length, 1);
  assert.equal(byKey.waterproof_rating.validations[0].name, "choices");
  assert.deepEqual(JSON.parse(byKey.waterproof_rating.validations[0].value), [
    "Not waterproof",
    "Water-resistant",
    "Waterproof 10 000 mm",
    "Waterproof 20 000 mm",
  ]);

  assert.equal(byKey.materials.type, "list.single_line_text_field");
  assert.deepEqual(byKey.materials.validations, []);
});

test("a repeat run creates nothing", async () => {
  const store: Store = {};
  const first = fakeAdmin(store);
  await ensureDefinitions(first.admin, "shop-b");

  const second = fakeAdmin(store);
  const result = await ensureDefinitions(second.admin, "shop-b");
  assert.equal(result.ok, true);
  assert.equal(creates(second.calls).length, 0);
});

test("existing definitions are used as they are and never overwritten", async () => {
  const store: Store = {
    weight: weightNode,
    rating: ratingNode,
    materials: materialsNode,
  };
  const { admin, calls } = fakeAdmin(store);
  const result = await ensureDefinitions(admin, "shop-c");

  assert.equal(result.ok, true);
  assert.equal(creates(calls).length, 0);
  if (result.ok) {
    // The live choices, not the original specification.
    assert.deepEqual(result.rules.ratingChoices, ["Fixture A", "Fixture B"]);
  }
});

test("only the missing definition is created", async () => {
  const store: Store = { weight: weightNode, rating: ratingNode };
  const { admin, calls } = fakeAdmin(store);
  const result = await ensureDefinitions(admin, "shop-d");

  assert.equal(result.ok, true);
  const sent = creates(calls);
  assert.equal(sent.length, 1);
  assert.equal((sent[0].variables?.definition as { key: string }).key, "materials");
});

test("an incompatible definition is explained and nothing is created", async () => {
  const store: Store = {
    weight: { type: { name: "number_decimal" }, validations: [] },
  };
  const { admin, calls } = fakeAdmin(store);
  const result = await ensureDefinitions(admin, "shop-e");

  assert.equal(result.ok, false);
  assert.equal(creates(calls).length, 0);
  if (!result.ok) {
    assert.match(result.problems.join(" "), /custom\.weight/);
    assert.match(result.problems.join(" "), /number_decimal/);
  }
});

test("a rating definition without usable choices is incompatible", () => {
  const assessment = assessDefinitions({
    weight: { nodes: [weightNode] },
    rating: {
      nodes: [{ type: { name: "single_line_text_field" }, validations: [] }],
    },
    materials: { nodes: [materialsNode] },
  });
  assert.equal(assessment.rules, null);
  assert.match(assessment.problems.join(" "), /waterproof_rating/);
});

test("an already-exists race is re-read and verified", async () => {
  // Another request creates the weight definition between our read and create.
  const store: Store = { rating: ratingNode, materials: materialsNode };
  const { admin, calls } = fakeAdmin(store, {
    createReply: (key) => {
      if (key !== "weight") return null;
      store.weight = weightNode; // the other request won
      return {
        data: {
          metafieldDefinitionCreate: {
            createdDefinition: null,
            userErrors: [
              { field: ["definition", "key"], message: "Key is in use", code: "TAKEN" },
            ],
          },
        },
      };
    },
  });
  const result = await ensureDefinitions(admin, "shop-f");

  assert.equal(result.ok, true);
  assert.equal(creates(calls).length, 1);
  // Initial read plus the verification read.
  assert.equal(
    calls.filter((call) => call.query.includes("SpecManagerDefinitions")).length,
    2,
  );
});

test("a TAKEN conflict with an incompatible winner is reported, not accepted", async () => {
  const store: Store = { rating: ratingNode, materials: materialsNode };
  const { admin } = fakeAdmin(store, {
    createReply: (key) => {
      if (key !== "weight") return null;
      store.weight = { type: { name: "single_line_text_field" }, validations: [] };
      return {
        data: {
          metafieldDefinitionCreate: {
            createdDefinition: null,
            userErrors: [{ field: ["definition"], message: "taken", code: "TAKEN" }],
          },
        },
      };
    },
  });
  const result = await ensureDefinitions(admin, "shop-g");
  assert.equal(result.ok, false);
});

test("an unrelated create error is not swallowed as success", async () => {
  const store: Store = {};
  const { admin } = fakeAdmin(store, {
    createReply: () => ({
      data: {
        metafieldDefinitionCreate: {
          createdDefinition: null,
          userErrors: [
            { field: ["definition", "name"], message: "Name is too long", code: "TOO_LONG" },
          ],
        },
      },
    }),
  });
  const result = await ensureDefinitions(admin, "shop-h");
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.problems.join(" "), /Name is too long/);
});

test("a TAKEN error mixed with another error is a failure", async () => {
  const { admin } = fakeAdmin({}, {
    createReply: () => ({
      data: {
        metafieldDefinitionCreate: {
          createdDefinition: null,
          userErrors: [
            { message: "taken", code: "TAKEN" },
            { message: "something else", code: "INVALID" },
          ],
        },
      },
    }),
  });
  const result = await ensureDefinitions(admin, "shop-i");
  assert.equal(result.ok, false);
});

test("a GraphQL access error is surfaced with a hint", async () => {
  const { admin } = fakeAdmin({}, {
    readReply: () => ({
      errors: [{ message: "Access denied for metafieldDefinitions field." }],
    }),
  });
  const result = await ensureDefinitions(admin, "shop-j");
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.match(result.problems.join(" "), /Access denied/);
    assert.match(result.problems.join(" "), /scopes/);
  }
});

test("a thrown network error is a failure, not success", async () => {
  const admin: GraphqlAdmin = {
    async graphql() {
      throw new Error("socket hang up");
    },
  };
  const result = await readSetup(admin);
  assert.equal(result.ok, false);
});

test("concurrent initialisation shares one run", async () => {
  const store: Store = {};
  const { admin, calls } = fakeAdmin(store);
  const [a, b] = await Promise.all([
    ensureDefinitions(admin, "shop-k"),
    ensureDefinitions(admin, "shop-k"),
  ]);
  assert.equal(a.ok, true);
  assert.equal(b.ok, true);
  assert.equal(creates(calls).length, 3);
});

test("readSetup never creates definitions", async () => {
  const { admin, calls } = fakeAdmin({});
  const result = await readSetup(admin);
  assert.equal(result.ok, false);
  assert.equal(creates(calls).length, 0);
});

test("setup sends no sample specification values", async () => {
  const { admin, calls } = fakeAdmin({});
  await ensureDefinitions(admin, "shop-l");
  for (const call of calls) {
    assert.equal(call.query.includes("metafieldsSet"), false);
  }
});