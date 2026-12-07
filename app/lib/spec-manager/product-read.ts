import type { GraphqlAdmin } from "./definition-setup.ts";
import { logQueryCost } from "./query-cost.ts";

type Metafield = { value: string } | null;

export type ProductSpecs = {
  id: string;
  title: string;
  weight: Metafield;
  rating: Metafield;
  materials: Metafield;
};

export type ProductRead =
  | { status: "ok"; product: ProductSpecs }
  | { status: "not_found" }
  | { status: "error" };

const PRODUCT_QUERY = `#graphql
  query SpecManagerProduct($id: ID!) {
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
  }
`;

export function productGid(numericId: string): string {
  return `gid://shopify/Product/${numericId}`;
}

export async function readProduct(
  admin: GraphqlAdmin,
  numericId: string,
): Promise<ProductRead> {
  try {
    const response = await admin.graphql(PRODUCT_QUERY, {
      variables: { id: productGid(numericId) },
    });
    const body = (await response.json()) as {
      data?: { product: ProductSpecs | null };
      errors?: unknown;
    };
    logQueryCost("product", body);

    if (body.errors || !body.data) return { status: "error" };
    if (!body.data.product) return { status: "not_found" };
    return { status: "ok", product: body.data.product };
  } catch {
    return { status: "error" };
  }
}