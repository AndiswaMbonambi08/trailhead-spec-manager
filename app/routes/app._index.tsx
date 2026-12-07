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
import { ensureDefinitions } from "../lib/spec-manager/definition-setup";
import { productPagination } from "../lib/spec-manager/pagination";
import { logQueryCost } from "../lib/spec-manager/query-cost";
import {
  decodeMaterials,
  decodeWeight,
  missingSpecsFromRaw,
  ratingState,
  weightUnitSymbol,
} from "../lib/spec-manager/stored-values";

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
};
type ProductRow = {
  id: string;
  title: string;
  weightText: string;
  ratingText: string;
  materialsText: string;
  missing: string[];
  malformed: boolean;
};

const EMPTY = "\u2014";

const emptyPageInfo: PageInfo = {
  hasNextPage: false,
  hasPreviousPage: false,
  startCursor: null,
  endCursor: null,
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);

  let variables: ReturnType<typeof productPagination>;
  try {
    variables = productPagination(new URL(request.url));
  } catch {
    throw new Response("Invalid pagination parameters.", { status: 400 });
  }

  // Creates any missing definitions (never any values), leaves existing
  // definitions unchanged and explains incompatible ones. Editing is
  // blocked while setup is unavailable.
  const setup = await ensureDefinitions(admin, session.shop);
  if (!setup.ok) {
    return {
      setupProblems: setup.problems,
      products: [] as ProductRow[],
      pageInfo: emptyPageInfo,
    };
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

  logQueryCost("products page", result);

  const products: ProductRow[] = result.data.products.nodes.map((product) => {
    const weight = decodeWeight(product.weight?.value);
    const materials = decodeMaterials(product.materials?.value);
    const rating = product.rating?.value ?? "";
    const outdated =
      ratingState(rating, setup.rules.ratingChoices) === "outdated";

    const ratingText = rating.trim()
      ? outdated
        ? `${rating} (not a current choice)`
        : rating
      : EMPTY;

    return {
      id: product.id,
      title: product.title,
      weightText:
        weight.status === "ok"
          ? `${weight.value.value} ${weightUnitSymbol[weight.value.unit]}`
          : EMPTY,
      ratingText,
      materialsText:
        materials.status === "ok" && materials.value.length
          ? materials.value.join(", ")
          : EMPTY,
      // Same presence rules as the Assignment 13.3 theme.
      missing: missingSpecsFromRaw({
        weight: product.weight?.value,
        rating: product.rating?.value,
        materials: product.materials?.value,
      }),
      malformed:
        weight.status === "malformed" || materials.status === "malformed",
    };
  });

  return {
    setupProblems: [] as string[],
    products,
    pageInfo: result.data.products.pageInfo,
  };
};

export default function ProductSpecsHome() {
  const { setupProblems, products, pageInfo } =
    useLoaderData<typeof loader>();
  const shopify = useAppBridge();
  const navigate = useNavigate();
  const location = useLocation();
  const navigation = useNavigation();
  const [pickerBusy, setPickerBusy] = useState(false);
  const [pickerError, setPickerError] = useState("");
  const busy = navigation.state !== "idle";
  const setupBlocked = setupProblems.length > 0;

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
    if (pickerBusy || setupBlocked) return;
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
        disabled={pickerBusy || busy || setupBlocked}
      >
        Edit a product
      </s-button>

      {setupBlocked && (
        <s-banner tone="critical" heading="Specification setup is unavailable">
          {setupProblems.map((problem) => (
            <s-paragraph key={problem}>{problem}</s-paragraph>
          ))}
          <s-paragraph>
            Editing is disabled until this is resolved. Reload the page to
            try setup again.
          </s-paragraph>
        </s-banner>
      )}

      {pickerError && <s-banner tone="critical">{pickerError}</s-banner>}

      {products.some((product) => product.malformed) && (
        <s-banner tone="warning">
          Some specifications could not be read. Those rows need review.
        </s-banner>
      )}

      {!setupBlocked && (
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
      )}
    </s-page>
  );
}

export const headers: HeadersFunction = (args) => boundary.headers(args);