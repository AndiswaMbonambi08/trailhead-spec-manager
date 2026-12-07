import type { GraphqlAdmin } from "./definition-setup.ts";
import { logQueryCost } from "./query-cost.ts";

export const NAMESPACE = "custom";

// Sent by the rating select when the stored rating is no longer one of the
// definition's choices and the merchant has left it untouched. The server only
// honours it after checking the stored value itself.
export const KEEP_CURRENT_RATING = "__keep_current_rating__";

export type SpecKey = "weight" | "waterproof_rating" | "materials";

const formFieldForKey: Record<SpecKey, string> = {
  weight: "weightValue",
  waterproof_rating: "rating",
  materials: "materials",
};

const metafieldTypes: Record<SpecKey, string> = {
  weight: "weight",
  waterproof_rating: "single_line_text_field",
  materials: "list.single_line_text_field",
};

export type ValidatedValues = {
  weight: { value: number; unit: string } | null;
  rating: string | null;
  materials: string[] | null;
};

export type SaveInput = {
  ownerId: string;
  values: ValidatedValues;
  // Which of the three metafields currently hold a value on the product.
  present: Record<SpecKey, boolean>;
  keepRating: boolean;
};

export type SetEntry = {
  ownerId: string;
  namespace: string;
  key: SpecKey;
  type: string;
  value: string;
};

export type RemoveEntry = {
  ownerId: string;
  namespace: string;
  key: SpecKey;
};

export type SavePlan = { set: SetEntry[]; remove: RemoveEntry[] };

// Owner, namespace and key are fixed by the server. Types come from the
// server's own table, never from the browser.
export function planSave(input: SaveInput): SavePlan {
  const { ownerId, values, present, keepRating } = input;
  const set: SetEntry[] = [];
  const remove: RemoveEntry[] = [];

  function entry(key: SpecKey, value: string): SetEntry {
    return { ownerId, namespace: NAMESPACE, key, type: metafieldTypes[key], value };
  }

  if (values.weight) {
    set.push(
      entry(
        "weight",
        JSON.stringify({
          value: values.weight.value,
          unit: values.weight.unit.toUpperCase(),
        }),
      ),
    );
  } else if (present.weight) {
    remove.push({ ownerId, namespace: NAMESPACE, key: "weight" });
  }

  if (values.rating !== null) {
    set.push(entry("waterproof_rating", values.rating));
  } else if (present.waterproof_rating && !keepRating) {
    remove.push({ ownerId, namespace: NAMESPACE, key: "waterproof_rating" });
  }

  if (values.materials) {
    set.push(entry("materials", JSON.stringify(values.materials)));
  } else if (present.materials) {
    remove.push({ ownerId, namespace: NAMESPACE, key: "materials" });
  }

  return { set, remove };
}

type UserError = {
  field?: string[] | null;
  message: string;
  code?: string | null;
  elementIndex?: number | null;
};

export type SaveResult =
  | { ok: true }
  | {
      ok: false;
      errors: Record<string, string>;
      // True when some changes were written before a later write failed.
      partial: boolean;
    };

const SET_MUTATION = `#graphql
  mutation SpecManagerSet($metafields: [MetafieldsSetInput!]!) {
    metafieldsSet(metafields: $metafields) {
      metafields {
        key
      }
      userErrors {
        field
        message
        code
        elementIndex
      }
    }
  }
`;

const DELETE_MUTATION = `#graphql
  mutation SpecManagerDelete($metafields: [MetafieldIdentifierInput!]!) {
    metafieldsDelete(metafields: $metafields) {
      deletedMetafields {
        key
        namespace
        ownerId
      }
      userErrors {
        field
        message
      }
    }
  }
`;

function indexOf(error: UserError): number | null {
  if (typeof error.elementIndex === "number") return error.elementIndex;
  const field = error.field;
  if (Array.isArray(field)) {
    const position = field.indexOf("metafields");
    const raw = position >= 0 ? field[position + 1] : undefined;
    if (raw !== undefined && /^\d+$/.test(raw)) return Number(raw);
  }
  return null;
}

export function mapUserErrors(
  userErrors: UserError[],
  keysByIndex: SpecKey[],
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const error of userErrors) {
    const index = indexOf(error);
    const key = index === null ? undefined : keysByIndex[index];
    const target = key ? formFieldForKey[key] : "form";
    if (!errors[target]) errors[target] = error.message;
  }
  return errors;
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : "unknown problem";
}

// One metafieldsSet for every non-empty value, then (only if something was
// cleared) one metafieldsDelete, because metafieldsSet cannot remove a
// metafield. Nothing here reports success unless every required call worked.
export async function executeSave(
  admin: GraphqlAdmin,
  plan: SavePlan,
): Promise<SaveResult> {
  let wroteSomething = false;

  if (plan.set.length) {
    try {
      const response = await admin.graphql(SET_MUTATION, {
        variables: { metafields: plan.set },
      });
      const body = (await response.json()) as {
        data?: {
          metafieldsSet?: { userErrors?: UserError[] } | null;
        };
        errors?: unknown;
      };
      logQueryCost("metafieldsSet", body);

      if (body.errors || !body.data?.metafieldsSet) {
        return {
          ok: false,
          partial: false,
          errors: { form: "Shopify could not save the specifications." },
        };
      }

      const userErrors = body.data.metafieldsSet.userErrors ?? [];
      if (userErrors.length) {
        return {
          ok: false,
          partial: false,
          errors: mapUserErrors(
            userErrors,
            plan.set.map((item) => item.key),
          ),
        };
      }
      wroteSomething = true;
    } catch (error) {
      return {
        ok: false,
        partial: false,
        errors: { form: `The specifications could not be saved: ${describe(error)}.` },
      };
    }
  }

  if (plan.remove.length) {
    const prefix = wroteSomething
      ? "Some changes were saved, but clearing a specification failed. "
      : "";

    try {
      const response = await admin.graphql(DELETE_MUTATION, {
        variables: { metafields: plan.remove },
      });
      const body = (await response.json()) as {
        data?: {
          metafieldsDelete?: { userErrors?: UserError[] } | null;
        };
        errors?: unknown;
      };
      logQueryCost("metafieldsDelete", body);

      if (body.errors || !body.data?.metafieldsDelete) {
        return {
          ok: false,
          partial: wroteSomething,
          errors: { form: `${prefix}Shopify could not clear the specification.` },
        };
      }

      const userErrors = body.data.metafieldsDelete.userErrors ?? [];
      if (userErrors.length) {
        const mapped = mapUserErrors(
          userErrors,
          plan.remove.map((item) => item.key),
        );
        if (wroteSomething) {
          mapped.form = `${prefix}${mapped.form ?? ""}`.trim();
        }
        return { ok: false, partial: wroteSomething, errors: mapped };
      }
    } catch (error) {
      return {
        ok: false,
        partial: wroteSomething,
        errors: {
          form: `${prefix}The specification could not be cleared: ${describe(error)}.`,
        },
      };
    }
  }

  return { ok: true };
}