import { useState } from "react";
import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import {
  Link,
  useLoaderData,
  useLocation,
  useNavigate,
  useNavigation,
} from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { productPagination } from "../lib/spec-manager/pagination";
import { missingSpecs } from "../lib/spec-manager/spec-presence";

type Metafield = { value: string } | null;
type Product = {
  id: string;
  title: string;
  weight: Metafield;
  rating: Metafield;
  materials: Metafield;
};
type PageInfo = {
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  startCursor: string | null;
  endCursor: string | null;
};
type ProductResponse = {
  data?: { products: { nodes: Product[]; pageInfo: PageInfo } };
  errors?: { message: string }[];
  extensions?: {
    cost?: { requestedQueryCost?: number; actualQueryCost?: number };
  };
};

function decodeWeight(field: Metafield) {
  if (!field) return null;
  try {
    const parsed: unknown = JSON.parse(field.value);
    if (!parsed || typeof parsed !== "object") return null;
    const { value, unit } = parsed as Record<string, unknown>;
    if (
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      typeof unit !== "string"
    ) return null;

    const units: Record<string, string> = {
      grams: "g", kilograms: "kg", ounces: "oz", pounds: "lb",
    };
    const normalisedUnit = unit.toLowerCase();
    if (!Object.hasOwn(units, normalisedUnit)) return null;
    return { value, unit: normalisedUnit };
  } catch {
    return null;
  }
}

function decodeMaterials(field: Metafield): string[] | null {
  if (!field) return null;
  try {
    const parsed: unknown = JSON.parse(field.value);
    if (
      Array.isArray(parsed) &&
      parsed.every((entry) => typeof entry === "string")
    ) return parsed as string[];
    return null;
  } catch {
    return null;
  }
}

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);

  let variables: ReturnType<typeof productPagination>;
  try {
    variables = productPagination(new URL(request.url));
  } catch {
    throw new Response("Invalid pagination parameters.", { status: 400 });
  }

  const response = await admin.graphql(
    `#graphql
      query SpecManagerProducts(
        $first: Int
        $after: String
        $last: Int
        $before: String
      ) {
        products(
          first: $first
          after: $after
          last: $last
          before: $before
          sortKey: ID
        ) {
          nodes {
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
          pageInfo {
            hasNextPage
            hasPreviousPage
            startCursor
            endCursor
          }
        }
      }
    `,
    { variables },
  );

  const result = (await response.json()) as ProductResponse;
  if (result.errors?.length || !result.data?.products) {
    console.error("Spec Manager product query failed.");
    throw new Response("Products could not be loaded. Please try again.", {
      status: 502,
    });
  }

  if (result.extensions?.cost) {
    console.info("Spec Manager product query cost", result.extensions.cost);
  }

  const products = result.data.products.nodes.map((product) => {
    const weight = decodeWeight(product.weight);
    const rating = product.rating?.value ?? null;
    const materials = decodeMaterials(product.materials);
    const units: Record<string, string> = {
      grams: "g", kilograms: "kg", ounces: "oz", pounds: "lb",
    };

    const malformed = Boolean(
      (product.weight && !weight) ||
      (product.materials && !materials),
    );

    return {
      id: product.id,
      title: product.title,
      weightText: weight ? `${weight.value} ${units[weight.unit]}` : "—",
      ratingText: rating?.trim() ? rating : "—",
      materialsText: materials?.length ? materials.join(", ") : "—",
      missing: missingSpecs({ weight, rating, materials }),
      malformed,
    };
  });

  return { products, pageInfo: result.data.products.pageInfo };
};

export default function ProductSpecsHome() {
  const { products, pageInfo } = useLoaderData<typeof loader>();
  const shopify = useAppBridge();
  const navigate = useNavigate();
  const location = useLocation();
  const navigation = useNavigation();
  const [pickerBusy, setPickerBusy] = useState(false);
  const [pickerError, setPickerError] = useState("");
  const busy = navigation.state !== "idle";

  function changePage(direction: "next" | "previous") {
    if (busy) return;
    const cursor =
      direction === "next" ? pageInfo.endCursor : pageInfo.startCursor;
    if (!cursor) return;

    const params = new URLSearchParams(location.search);
    params.delete("after");
    params.delete("before");
    params.set(direction === "next" ? "after" : "before", cursor);
    navigate({ pathname: "/app", search: `?${params.toString()}` });
  }

  async function pickProduct() {
    if (pickerBusy) return;
    setPickerBusy(true);
    try {
      const selection = await shopify.resourcePicker({ type: "product" });
      if (!selection?.length) return;

      const id = selection[0].id.split("/").pop();
      if (!id || !/^\d+$/.test(id)) {
        throw new Error("Invalid product selection.");
      }

      setPickerError("");
      navigate(`/app/products/${id}`);
    } catch {
      setPickerError("The product picker could not complete. Please try again.");
    } finally {
      setPickerBusy(false);
    }
  }

  return (
    <s-page heading="Product specifications">
      <s-button
        slot="primary-action"
        onClick={pickProduct}
        disabled={pickerBusy || busy}
      >
        Edit a product
      </s-button>

      {pickerError && (
        <s-banner tone="critical">{pickerError}</s-banner>
      )}

      {products.some((product) => product.malformed) && (
        <s-banner tone="warning">
          Some specifications could not be read. Those rows need review.
        </s-banner>
      )}

      <s-section heading="Trailhead Gear specs">
        <s-table
          paginate
          hasNextPage={pageInfo.hasNextPage && !busy}
          hasPreviousPage={pageInfo.hasPreviousPage && !busy}
          onNextPage={() => changePage("next")}
          onPreviousPage={() => changePage("previous")}
        >
          <s-table-header-row>
            <s-table-header>Product</s-table-header>
            <s-table-header>Weight</s-table-header>
            <s-table-header>Waterproof rating</s-table-header>
            <s-table-header>Materials</s-table-header>
            <s-table-header>Status</s-table-header>
          </s-table-header-row>
          <s-table-body>
            {products.map((product) => (
              <s-table-row key={product.id}>
                <s-table-cell>
                  <Link to={`/app/products/${product.id.split("/").pop()}`}>
                    {product.title}
                  </Link>
                </s-table-cell>
                <s-table-cell>{product.weightText}</s-table-cell>
                <s-table-cell>{product.ratingText}</s-table-cell>
                <s-table-cell>{product.materialsText}</s-table-cell>
                <s-table-cell>
                  {product.malformed ? (
                    <s-badge tone="warning">Specs need review</s-badge>
                  ) : product.missing.length ? (
                    <s-badge tone="warning">Missing specs</s-badge>
                  ) : (
                    <s-badge tone="success">Complete specs</s-badge>
                  )}
                </s-table-cell>
              </s-table-row>
            ))}
          </s-table-body>
        </s-table>
        {!products.length && <s-paragraph>No products found.</s-paragraph>}
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (args) => boundary.headers(args);