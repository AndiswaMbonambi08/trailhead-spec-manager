import { definitionRules } from "./definition-rules.ts";
import { logQueryCost } from "./query-cost.ts";

export type GraphqlAdmin = {
  graphql: (
    query: string,
    options?: { variables?: Record<string, unknown> },
  ) => Promise<{ json: () => Promise<unknown> }>;
};

export type DefinitionKey = "weight" | "waterproof_rating" | "materials";
type Alias = "weight" | "rating" | "materials";

export type Rules = ReturnType<typeof definitionRules>;

type Validation = { name: string; value: string };
type DefinitionNode = {
  type: { name: string };
  validations: Validation[];
};
type DefinitionData = Record<Alias, { nodes: DefinitionNode[] }>;

const keys: DefinitionKey[] = ["weight", "waterproof_rating", "materials"];

// Specification used only to CREATE missing definitions. Existing live
// definitions are authoritative and are never overwritten or compared with
// this list at runtime.
const originalRatingChoices = [
  "Not waterproof",
  "Water-resistant",
  "Waterproof 10 000 mm",
  "Waterproof 20 000 mm",
];

type RequiredDefinition = {
  name: string;
  type: string;
  validations: Validation[];
};

const requiredDefinitions: Record<DefinitionKey, RequiredDefinition> = {
  weight: {
    name: "Weight",
    type: "weight",
    validations: [
      { name: "min", value: '{"value":1.0,"unit":"GRAMS"}' },
      { name: "max", value: '{"value":50.0,"unit":"KILOGRAMS"}' },
    ],
  },
  waterproof_rating: {
    name: "Waterproof rating",
    type: "single_line_text_field",
    validations: [
      { name: "choices", value: JSON.stringify(originalRatingChoices) },
    ],
  },
  materials: {
    name: "Materials",
    type: "list.single_line_text_field",
    validations: [],
  },
};

const DEFINITIONS_QUERY = `#graphql
  query SpecManagerDefinitions {
    weight: metafieldDefinitions(
      ownerType: PRODUCT
      namespace: "custom"
      key: "weight"
      first: 1
    ) {
      nodes {
        type { name }
        validations { name value }
      }
    }
    rating: metafieldDefinitions(
      ownerType: PRODUCT
      namespace: "custom"
      key: "waterproof_rating"
      first: 1
    ) {
      nodes {
        type { name }
        validations { name value }
      }
    }
    materials: metafieldDefinitions(
      ownerType: PRODUCT
      namespace: "custom"
      key: "materials"
      first: 1
    ) {
      nodes {
        type { name }
        validations { name value }
      }
    }
  }
`;

const CREATE_MUTATION = `#graphql
  mutation SpecManagerCreateDefinition($definition: MetafieldDefinitionInput!) {
    metafieldDefinitionCreate(definition: $definition) {
      createdDefinition {
        id
      }
      userErrors {
        field
        message
        code
      }
    }
  }
`;

// Used to check one definition at a time with the existing two-argument
// rules parser.
const placeholderWeight: Validation[] = [
  { name: "min", value: '{"value":1,"unit":"GRAMS"}' },
  { name: "max", value: '{"value":2,"unit":"GRAMS"}' },
];
const placeholderRating: Validation[] = [
  { name: "choices", value: '["placeholder"]' },
];

export type Assessment = {
  rules: Rules | null;
  missing: DefinitionKey[];
  problems: string[];
};

function describe(error: unknown): string {
  return error instanceof Error ? error.message : "unknown problem";
}

export function assessDefinitions(data: DefinitionData): Assessment {
  const missing: DefinitionKey[] = [];
  const problems: string[] = [];

  const weight = data.weight.nodes[0];
  const rating = data.rating.nodes[0];
  const materials = data.materials.nodes[0];

  if (!weight) {
    missing.push("weight");
  } else if (weight.type.name !== "weight") {
    problems.push(
      `custom.weight exists with type "${weight.type.name}", but the app ` +
        `needs type "weight". Change or remove that definition in the admin.`,
    );
  } else {
    try {
      definitionRules(weight.validations, placeholderRating);
    } catch (error) {
      problems.push(
        `custom.weight has unusable min/max validations (${describe(error)}) ` +
          "The app needs one minimum and one maximum weight.",
      );
    }
  }

  if (!rating) {
    missing.push("waterproof_rating");
  } else if (rating.type.name !== "single_line_text_field") {
    problems.push(
      `custom.waterproof_rating exists with type "${rating.type.name}", but ` +
        'the app needs type "single_line_text_field".',
    );
  } else {
    try {
      definitionRules(placeholderWeight, rating.validations);
    } catch (error) {
      problems.push(
        `custom.waterproof_rating has unusable choices (${describe(error)}) ` +
          "The app needs a list of distinct, nonblank choices.",
      );
    }
  }

  if (!materials) {
    missing.push("materials");
  } else if (materials.type.name !== "list.single_line_text_field") {
    problems.push(
      `custom.materials exists with type "${materials.type.name}", but the ` +
        'app needs type "list.single_line_text_field".',
    );
  }

  let rules: Rules | null = null;
  if (!missing.length && !problems.length && weight && rating) {
    try {
      rules = definitionRules(weight.validations, rating.validations);
    } catch (error) {
      problems.push(`The definitions could not be combined (${describe(error)}).`);
    }
  }

  return { rules, missing, problems };
}

export type SetupResult =
  | { ok: true; rules: Rules; created: DefinitionKey[] }
  | { ok: false; problems: string[] };

function graphqlErrorText(errors: unknown): string {
  if (!Array.isArray(errors)) return "unknown error";
  const messages = errors
    .map((entry) =>
      entry && typeof entry === "object" && "message" in entry
        ? String((entry as { message: unknown }).message)
        : "",
    )
    .filter(Boolean);
  return messages.join("; ") || "unknown error";
}

function accessHint(text: string): string {
  return /access|scope|permission|denied/i.test(text)
    ? " Check that the app has the required access scopes and that they " +
        "have been approved for this store."
    : "";
}

type Fetched =
  | { ok: true; data: DefinitionData }
  | { ok: false; problem: string };

async function fetchDefinitions(admin: GraphqlAdmin): Promise<Fetched> {
  try {
    const response = await admin.graphql(DEFINITIONS_QUERY);
    const body = (await response.json()) as {
      data?: Partial<DefinitionData>;
      errors?: unknown;
    };
    logQueryCost("definitions", body);

    if (body.errors) {
      const text = graphqlErrorText(body.errors);
      return {
        ok: false,
        problem: `Shopify could not read the metafield definitions: ${text}.${accessHint(text)}`,
      };
    }

    const data = body.data;
    if (
      !data ||
      !Array.isArray(data.weight?.nodes) ||
      !Array.isArray(data.rating?.nodes) ||
      !Array.isArray(data.materials?.nodes)
    ) {
      return {
        ok: false,
        problem: "Shopify returned an unexpected response for the definitions.",
      };
    }

    return { ok: true, data: data as DefinitionData };
  } catch (error) {
    return {
      ok: false,
      problem: `The metafield definitions could not be read: ${describe(error)}.`,
    };
  }
}

function toResult(assessment: Assessment, created: DefinitionKey[]): SetupResult {
  if (assessment.rules && !assessment.missing.length && !assessment.problems.length) {
    return { ok: true, rules: assessment.rules, created };
  }

  const problems = [...assessment.problems];
  for (const key of assessment.missing) {
    problems.push(`custom.${key} is missing.`);
  }
  return { ok: false, problems };
}

// Read-only: never creates anything. Used by the save action.
export async function readSetup(admin: GraphqlAdmin): Promise<SetupResult> {
  const fetched = await fetchDefinitions(admin);
  if (!fetched.ok) return { ok: false, problems: [fetched.problem] };
  return toResult(assessDefinitions(fetched.data), []);
}

type CreateOutcome =
  | { kind: "created" }
  | { kind: "taken" }
  | { kind: "failed"; problem: string };

async function createDefinition(
  admin: GraphqlAdmin,
  key: DefinitionKey,
): Promise<CreateOutcome> {
  const spec = requiredDefinitions[key];

  try {
    const response = await admin.graphql(CREATE_MUTATION, {
      variables: {
        definition: {
          name: spec.name,
          namespace: "custom",
          key,
          ownerType: "PRODUCT",
          type: spec.type,
          validations: spec.validations,
          access: { storefront: "PUBLIC_READ" },
        },
      },
    });
    const body = (await response.json()) as {
      data?: {
        metafieldDefinitionCreate?: {
          createdDefinition?: { id: string } | null;
          userErrors?: { field?: string[]; message: string; code?: string }[];
        } | null;
      };
      errors?: unknown;
    };
    logQueryCost(`create custom.${key}`, body);

    if (body.errors) {
      const text = graphqlErrorText(body.errors);
      return {
        kind: "failed",
        problem: `custom.${key} could not be created: ${text}.${accessHint(text)}`,
      };
    }

    const payload = body.data?.metafieldDefinitionCreate;
    if (!payload) {
      return {
        kind: "failed",
        problem: `custom.${key} could not be created: unexpected response.`,
      };
    }

    const userErrors = payload.userErrors ?? [];
    if (userErrors.length) {
      // Another request may have created the same definition first. That is
      // the only error treated as a possible success, and only after the
      // definition has been read back and checked.
      if (userErrors.every((entry) => entry.code === "TAKEN")) {
        return { kind: "taken" };
      }
      const text = userErrors.map((entry) => entry.message).join("; ");
      return {
        kind: "failed",
        problem: `custom.${key} could not be created: ${text}.`,
      };
    }

    if (!payload.createdDefinition) {
      return {
        kind: "failed",
        problem: `custom.${key} could not be created: nothing was returned.`,
      };
    }

    return { kind: "created" };
  } catch (error) {
    return {
      kind: "failed",
      problem: `custom.${key} could not be created: ${describe(error)}.`,
    };
  }
}

async function runEnsure(admin: GraphqlAdmin): Promise<SetupResult> {
  const first = await fetchDefinitions(admin);
  if (!first.ok) return { ok: false, problems: [first.problem] };

  const before = assessDefinitions(first.data);
  if (before.problems.length) {
    // Incompatible existing definitions are explained, never overwritten.
    return toResult(before, []);
  }
  if (!before.missing.length) return toResult(before, []);

  const created: DefinitionKey[] = [];
  const problems: string[] = [];

  for (const key of keys) {
    if (!before.missing.includes(key)) continue;
    const outcome = await createDefinition(admin, key);
    if (outcome.kind === "created") created.push(key);
    if (outcome.kind === "failed") problems.push(outcome.problem);
  }

  if (problems.length) return { ok: false, problems };

  // Re-read and verify, which also covers the already-exists race.
  const second = await fetchDefinitions(admin);
  if (!second.ok) return { ok: false, problems: [second.problem] };
  return toResult(assessDefinitions(second.data), created);
}

const inFlight = new Map<string, Promise<SetupResult>>();

// Idempotent and safe under concurrent calls: callers for the same store
// share one in-flight run, and a create conflict is re-read and verified.
export function ensureDefinitions(
  admin: GraphqlAdmin,
  lockKey: string,
): Promise<SetupResult> {
  const existing = inFlight.get(lockKey);
  if (existing) return existing;

  const run = runEnsure(admin).finally(() => {
    inFlight.delete(lockKey);
  });
  inFlight.set(lockKey, run);
  return run;
}