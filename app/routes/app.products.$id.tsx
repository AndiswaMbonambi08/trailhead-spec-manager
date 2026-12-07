import { useState } from "react";
import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { Link, useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { definitionRules } from "../lib/spec-manager/definition-rules";

type Definition = {
  type: { name: string };
  validations: { name: string; value: string }[];
};
type Metafield = { value: string } | null;
type QueryResult = {
  data?: {
    product: {
      id: string;
      title: string;
      weight: Metafield;
      rating: Metafield;
      materials: Metafield;
    } | null;
    weightDefinition: { nodes: Definition[] };
    ratingDefinition: { nodes: Definition[] };
  };
  errors?: { message: string }[];
};

function readWeight(field: Metafield) {
  if (!field) return { value: "", unit: "grams" };

  const parsed: unknown = JSON.parse(field.value);
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid stored weight.");
  }

  const { value, unit } = parsed as Record<string, unknown>;
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    typeof unit !== "string" ||
    !["grams", "kilograms", "ounces", "pounds"].includes(unit.toLowerCase())
  ) {
    throw new Error("Invalid stored weight.");
  }

  return { value: String(value), unit: unit.toLowerCase() };
}

function readMaterials(field: Metafield): string[] {
  if (!field) return [];

  const parsed: unknown = JSON.parse(field.value);
  if (
    !Array.isArray(parsed) ||
    !parsed.every((entry) => typeof entry === "string")
  ) {
    throw new Error("Invalid stored materials.");
  }

  return parsed as string[];
}

export const loader = async ({ request, params }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);

  if (!params.id || !/^\d+$/.test(params.id)) {
    throw new Response("Invalid product ID.", { status: 400 });
  }

  const response = await admin.graphql(
    `#graphql
      query SpecManagerEdit($id: ID!) {
        product(id: $id) {
          id
          title
          weight: metafield(namespace: "custom", key: "weight") {
            value
          }
          rating: metafield(namespace: "custom", key: "waterproof_rating") {
            value
          }
          materials: metafield(namespace: "custom", key: "materials") {
            value
          }
        }
        weightDefinition: metafieldDefinitions(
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
        ratingDefinition: metafieldDefinitions(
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
      }
    `,
    { variables: { id: `gid://shopify/Product/${params.id}` } },
  );

  const result = (await response.json()) as QueryResult;
  if (result.errors?.length || !result.data) {
    throw new Response("Product specifications could not be loaded.", {
      status: 502,
    });
  }

  const { product, weightDefinition, ratingDefinition } = result.data;
  if (!product) {
    throw new Response("Product not found.", { status: 404 });
  }

  const weightDef = weightDefinition.nodes[0];
  const ratingDef = ratingDefinition.nodes[0];
  let setupError = "";
  let ratingChoices: string[] = [];
  let minGrams: number | null = null;
  let maxGrams: number | null = null;

  try {
    if (
      weightDef?.type.name !== "weight" ||
      ratingDef?.type.name !== "single_line_text_field"
    ) {
      throw new Error("Missing or incompatible definitions.");
    }

    const rules = definitionRules(
      weightDef.validations,
      ratingDef.validations,
    );
    ratingChoices = rules.ratingChoices;
    minGrams = rules.minGrams;
    maxGrams = rules.maxGrams;
  } catch {
    setupError =
      "Required weight or waterproof-rating definitions are missing or " +
      "incompatible. Automatic definition setup is not implemented yet.";
  }

  let weight = { value: "", unit: "grams" };
  let materials: string[] = [];
  let storedDataError = "";

  try {
    weight = readWeight(product.weight);
    materials = readMaterials(product.materials);
  } catch {
    storedDataError =
      "A stored specification could not be decoded. No values have been changed.";
  }

  return {
    productId: product.id,
    title: product.title,
    weight,
    rating: product.rating?.value ?? "",
    materials,
    ratingChoices,
    minGrams,
    maxGrams,
    setupError,
    storedDataError,
  };
};

function SpecForm({
  initial,
}: {
  initial: ReturnType<typeof useLoaderData<typeof loader>>;
}) {
  const [materials, setMaterials] = useState(
    initial.materials.map((value, index) => ({ id: index, value })),
  );
  const [nextId, setNextId] = useState(initial.materials.length);

  return (
    <s-section heading="Specifications">
      <form onSubmit={(event) => event.preventDefault()}>
        <s-stack direction="block" gap="base">
          <s-number-field
            name="weightValue"
            label="Weight"
            defaultValue={initial.weight.value}
          />

          <s-select name="weightUnit" label="Weight unit">
            <s-option value="grams" selected={initial.weight.unit === "grams"}>Grams</s-option>
            <s-option value="kilograms" selected={initial.weight.unit === "kilograms"}>Kilograms</s-option>
            <s-option value="ounces" selected={initial.weight.unit === "ounces"}>Ounces</s-option>
            <s-option value="pounds" selected={initial.weight.unit === "pounds"}>Pounds</s-option>
          </s-select>

          {initial.minGrams !== null && initial.maxGrams !== null && (
            <s-paragraph>
              Definition range: {initial.minGrams} g to {initial.maxGrams} g.
            </s-paragraph>
          )}

          <s-select name="rating" label="Waterproof rating">
            <s-option
              value=""
              selected={!initial.ratingChoices.includes(initial.rating)}
            >
              No rating
            </s-option>
            {initial.ratingChoices.map((choice) => (
              <s-option
                key={choice}
                value={choice}
                selected={choice === initial.rating}
              >
                {choice}
              </s-option>
            ))}
          </s-select>

          {initial.rating &&
            !initial.ratingChoices.includes(initial.rating) && (
              <s-banner tone="warning">
                The stored rating, &quot;{initial.rating}&quot;, is not one of the
                current definition choices. No stored value has been changed.
              </s-banner>
            )}

          <s-heading>Materials</s-heading>

          {materials.map((material, index) => (
            <s-stack key={material.id} direction="block" gap="small">
              <s-text-field
                name="materials"
                label={`Material ${index + 1}`}
                defaultValue={material.value}
                onInput={(event) => {
                  const value = event.currentTarget.value;
                  setMaterials((current) =>
                    current.map((entry) =>
                      entry.id === material.id ? { ...entry, value } : entry,
                    ),
                  );
                }}
              />
              <s-button
                type="button"
                onClick={() =>
                  setMaterials((current) =>
                    current.filter((entry) => entry.id !== material.id),
                  )
                }
              >
                Remove material {index + 1}
              </s-button>
            </s-stack>
          ))}

          <s-button
            type="button"
            disabled={materials.length >= 20}
            onClick={() => {
              setMaterials((current) => [
                ...current,
                { id: nextId, value: "" },
              ]);
              setNextId((current) => current + 1);
            }}
          >
            Add material
          </s-button>

          <s-button type="button" disabled>
            Save unavailable
          </s-button>
        </s-stack>
      </form>
    </s-section>
  );
}

export default function ProductSpecsEdit() {
  const data = useLoaderData<typeof loader>();

  return (
    <s-page heading={data.title}>
      <s-section>
        <Link to="/app">Back to product specs</Link>
      </s-section>

      <s-banner tone="warning">
        Form preview only. Changes are not saved. The save action and
        automatic definition setup are not implemented.
      </s-banner>

      {data.setupError && (
        <s-banner tone="critical">{data.setupError}</s-banner>
      )}
      {data.storedDataError && (
        <s-banner tone="critical">{data.storedDataError}</s-banner>
      )}

      {!data.setupError && !data.storedDataError && (
        <SpecForm key={data.productId} initial={data} />
      )}
    </s-page>
  );
}

export const headers: HeadersFunction = (args) => boundary.headers(args);