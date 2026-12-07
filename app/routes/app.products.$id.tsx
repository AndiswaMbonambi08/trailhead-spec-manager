import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type {
  ActionFunctionArgs,
  HeadersFunction,
  LoaderFunctionArgs,
} from "react-router";
import {
  data,
  Link,
  useActionData,
  useLoaderData,
  useNavigation,
  useSubmit,
} from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import {
  ensureDefinitions,
  readSetup,
} from "../lib/spec-manager/definition-setup";
import { readProduct } from "../lib/spec-manager/product-read";
import {
  executeSave,
  KEEP_CURRENT_RATING,
  planSave,
} from "../lib/spec-manager/save-specs";
import {
  decodeMaterials,
  decodeWeight,
  ratingState,
} from "../lib/spec-manager/stored-values";
import { validateSpecs } from "../lib/spec-manager/validate-specs";

type Submitted = {
  weightValue: string;
  weightUnit: string;
  rating: string;
  materials: string[];
};

type ActionResult =
  | { ok: true }
  | { ok: false; errors: Record<string, string>; submitted: Submitted };

function validRouteId(id: string | undefined): id is string {
  return Boolean(id && /^\d+$/.test(id));
}

export const loader = async ({ request, params }: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);

  if (!validRouteId(params.id)) {
    throw new Response("Invalid product ID.", { status: 400 });
  }

  // Creates missing definitions, leaves existing ones unchanged and
  // explains incompatible ones.
  const setup = await ensureDefinitions(admin, session.shop);
  const read = await readProduct(admin, params.id);

  if (read.status === "not_found") {
    throw new Response("Product not found.", { status: 404 });
  }
  if (read.status === "error") {
    throw new Response("Product specifications could not be loaded.", {
      status: 502,
    });
  }

  const product = read.product;
  const base = {
    productId: product.id,
    title: product.title,
    setupProblems: setup.ok ? [] : setup.problems,
    storedDataError: "",
    values: {
      weightValue: "",
      weightUnit: "grams",
      rating: "",
      materials: [] as string[],
    } satisfies Submitted,
    ratingChoices: [] as string[],
    storedRating: "",
    ratingOutdated: false,
    minGrams: null as number | null,
    maxGrams: null as number | null,
  };

  if (!setup.ok) return base;

  const weight = decodeWeight(product.weight?.value);
  const materials = decodeMaterials(product.materials?.value);
  if (weight.status === "malformed" || materials.status === "malformed") {
    return {
      ...base,
      storedDataError:
        "A stored specification could not be decoded. No values have been changed.",
    };
  }

  const storedRating = product.rating?.value ?? "";
  const outdated =
    ratingState(storedRating, setup.rules.ratingChoices) === "outdated";

  return {
    ...base,
    values: {
      weightValue: weight.status === "ok" ? String(weight.value.value) : "",
      weightUnit: weight.status === "ok" ? weight.value.unit : "grams",
      rating: outdated ? KEEP_CURRENT_RATING : storedRating,
      materials: materials.status === "ok" ? materials.value : [],
    },
    ratingChoices: setup.rules.ratingChoices,
    storedRating,
    ratingOutdated: outdated,
    minGrams: setup.rules.minGrams,
    maxGrams: setup.rules.maxGrams,
  };
};

function echo(form: FormData): Submitted {
  const text = (name: string) => {
    const entry = form.get(name);
    return typeof entry === "string" ? entry.slice(0, 500) : "";
  };
  return {
    weightValue: text("weightValue"),
    weightUnit: text("weightUnit"),
    rating: text("rating"),
    materials: form
      .getAll("materials")
      .filter((entry): entry is string => typeof entry === "string")
      .slice(0, 50)
      .map((entry) => entry.slice(0, 500)),
  };
}

export const action = async ({ request, params }: ActionFunctionArgs) => {
  // Authentication comes first; nothing below runs for an unauthenticated
  // request.
  const { admin } = await authenticate.admin(request);

  if (!validRouteId(params.id)) {
    throw new Response("Invalid product ID.", { status: 400 });
  }
  if (request.method !== "POST") {
    throw new Response("Method not allowed.", { status: 405 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new Response("Malformed form submission.", { status: 400 });
  }
  const submitted = echo(form);

  const refuse = (errors: Record<string, string>, status = 422) =>
    data<ActionResult>({ ok: false, errors, submitted }, { status });

  // Current definitions are read from Shopify on every submission. Nothing
  // from the browser is trusted for choices, bounds, types or ownership.
  const setup = await readSetup(admin);
  if (!setup.ok) {
    return refuse({ form: setup.problems.join(" ") }, 409);
  }

  const read = await readProduct(admin, params.id);
  if (read.status === "not_found") {
    throw new Response("Product not found.", { status: 404 });
  }
  if (read.status === "error") {
    return refuse(
      { form: "The product could not be read, so nothing was saved." },
      502,
    );
  }
  const product = read.product;

  // Work on a copy so the sentinel can be translated for the validator.
  const checked = new FormData();
  for (const [name, value] of form.entries()) checked.append(name, value);

  let keepRating = false;
  const sentinelErrors: Record<string, string> = {};
  if (form.get("rating") === KEEP_CURRENT_RATING) {
    const stored = product.rating?.value ?? "";
    if (ratingState(stored, setup.rules.ratingChoices) === "outdated") {
      keepRating = true;
      checked.set("rating", "");
    } else {
      sentinelErrors.rating = "Choose a rating from the current definition.";
      checked.set("rating", "");
    }
  }

  const result = validateSpecs(checked, setup.rules);
  if (!result.ok || Object.keys(sentinelErrors).length) {
    return refuse({ ...(result.ok ? {} : result.errors), ...sentinelErrors });
  }

  const plan = planSave({
    ownerId: product.id,
    values: result.values,
    present: {
      weight: Boolean(product.weight?.value?.trim()),
      waterproof_rating: Boolean(product.rating?.value?.trim()),
      materials: Boolean(product.materials?.value?.trim()),
    },
    keepRating,
  });

  const saved = await executeSave(admin, plan);
  if (!saved.ok) return refuse(saved.errors, saved.partial ? 500 : 422);

  return data<ActionResult>({ ok: true });
};

function normalised(values: Submitted) {
  return JSON.stringify({
    weightValue: values.weightValue.trim(),
    weightUnit: values.weightUnit,
    rating: values.rating,
    materials: values.materials.map((entry) => entry.trim()),
  });
}

type LoaderData = ReturnType<typeof useLoaderData<typeof loader>>;

function SpecForm({
  initial,
  stored,
  ratingChoices,
  storedRating,
  ratingOutdated,
  minGrams,
  maxGrams,
  errors,
}: {
  initial: Submitted;
  stored: Submitted;
  ratingChoices: string[];
  storedRating: string;
  ratingOutdated: boolean;
  minGrams: number | null;
  maxGrams: number | null;
  errors: Record<string, string>;
}) {
  const submit = useSubmit();
  const navigation = useNavigation();
  const busy = navigation.state !== "idle";
  const submitting = useRef(false);

  const [weightValue, setWeightValue] = useState(initial.weightValue);
  const [weightUnit, setWeightUnit] = useState(initial.weightUnit);
  const [rating, setRating] = useState(initial.rating);
  const [materials, setMaterials] = useState(
    initial.materials.map((value, index) => ({ id: index, value })),
  );
  const [nextId, setNextId] = useState(initial.materials.length);
  const [resets, setResets] = useState(0);

  useEffect(() => {
    if (navigation.state === "idle") submitting.current = false;
  }, [navigation.state]);

  const current: Submitted = {
    weightValue,
    weightUnit,
    rating,
    materials: materials.map((entry) => entry.value),
  };
  // Dirty-state is measured against what is stored, so a refused
  // submission stays dirty.
  const dirty = normalised(current) !== normalised(stored);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Guards repeated clicks before the navigation state has updated.
    if (busy || submitting.current || !dirty) return;
    submitting.current = true;

    const body = new FormData();
    body.set("weightValue", weightValue);
    body.set("weightUnit", weightUnit);
    body.set("rating", rating);
    for (const entry of materials) body.append("materials", entry.value);
    submit(body, { method: "post" });
  }

  function handleReset() {
    setWeightValue(stored.weightValue);
    setWeightUnit(stored.weightUnit);
    setRating(stored.rating);
    setMaterials(stored.materials.map((value, index) => ({ id: index, value })));
    setNextId(stored.materials.length);
    setResets((count) => count + 1);
  }

  return (
    <s-section heading="Specifications">
      <form
        key={resets}
        data-save-bar
        onSubmit={handleSubmit}
        onReset={handleReset}
      >
        <s-stack direction="block" gap="base">
          {errors.form && (
            <s-banner tone="critical">{errors.form}</s-banner>
          )}

          <s-number-field
            name="weightValue"
            label="Weight"
            defaultValue={initial.weightValue}
            error={errors.weightValue}
            disabled={busy}
            onInput={(event) => setWeightValue(event.currentTarget.value)}
          />

          <s-select
            name="weightUnit"
            label="Weight unit"
            error={errors.weightUnit}
            disabled={busy}
            onChange={(event) => setWeightUnit(event.currentTarget.value)}
          >
            <s-option value="grams" selected={initial.weightUnit === "grams"}>Grams</s-option>
            <s-option value="kilograms" selected={initial.weightUnit === "kilograms"}>Kilograms</s-option>
            <s-option value="ounces" selected={initial.weightUnit === "ounces"}>Ounces</s-option>
            <s-option value="pounds" selected={initial.weightUnit === "pounds"}>Pounds</s-option>
          </s-select>

          {minGrams !== null && maxGrams !== null && (
            <s-paragraph>
              Definition range: {minGrams} g to {maxGrams} g.
            </s-paragraph>
          )}

          <s-select
            name="rating"
            label="Waterproof rating"
            error={errors.rating}
            disabled={busy}
            onChange={(event) => setRating(event.currentTarget.value)}
          >
            <s-option value="" selected={initial.rating === ""}>
              No rating
            </s-option>
            {ratingOutdated && (
              <s-option
                value={KEEP_CURRENT_RATING}
                selected={initial.rating === KEEP_CURRENT_RATING}
              >
                Keep current: {storedRating} (not a current choice)
              </s-option>
            )}
            {ratingChoices.map((choice) => (
              <s-option
                key={choice}
                value={choice}
                selected={choice === initial.rating}
              >
                {choice}
              </s-option>
            ))}
          </s-select>

          {ratingOutdated && (
            <s-banner tone="warning">
              The stored rating, &quot;{storedRating}&quot;, is not one of the
              current definition choices. It stays as it is unless you choose
              a rating or &quot;No rating&quot;.
            </s-banner>
          )}

          <s-heading>Materials</s-heading>

          {errors.materials && (
            <s-text tone="critical">{errors.materials}</s-text>
          )}

          {materials.map((material, index) => (
            <s-stack key={material.id} direction="block" gap="small">
              <s-text-field
                name="materials"
                label={`Material ${index + 1}`}
                defaultValue={material.value}
                disabled={busy}
                onInput={(event) => {
                  const value = event.currentTarget.value;
                  setMaterials((list) =>
                    list.map((entry) =>
                      entry.id === material.id ? { ...entry, value } : entry,
                    ),
                  );
                }}
              />
              <s-button
                type="button"
                disabled={busy}
                onClick={() =>
                  setMaterials((list) =>
                    list.filter((entry) => entry.id !== material.id),
                  )
                }
              >
                Remove material {index + 1}
              </s-button>
            </s-stack>
          ))}

          <s-button
            type="button"
            disabled={busy || materials.length >= 20}
            onClick={() => {
              setMaterials((list) => [...list, { id: nextId, value: "" }]);
              setNextId((id) => id + 1);
            }}
          >
            Add material
          </s-button>
        </s-stack>
      </form>
    </s-section>
  );
}

export default function ProductSpecsEdit() {
  const loaded: LoaderData = useLoaderData<typeof loader>();
  const actionData = useActionData() as ActionResult | undefined;
  const shopify = useAppBridge();

  // Only a fully successful save produces a toast.
  useEffect(() => {
    if (actionData?.ok === true) {
      shopify.toast.show("Specifications saved");
    }
  }, [actionData, shopify]);

  const refused = actionData && !actionData.ok ? actionData : null;
  const initial: Submitted = refused ? refused.submitted : loaded.values;
  const errors = refused ? refused.errors : {};
  const blocked =
    loaded.setupProblems.length > 0 || Boolean(loaded.storedDataError);

  return (
    <s-page heading={loaded.title}>
      <s-section>
        <Link to="/app">Back to product specs</Link>
      </s-section>

      {loaded.setupProblems.length > 0 && (
        <s-banner tone="critical" heading="Specification setup is unavailable">
          {loaded.setupProblems.map((problem) => (
            <s-paragraph key={problem}>{problem}</s-paragraph>
          ))}
          <s-paragraph>Editing is disabled until this is resolved.</s-paragraph>
        </s-banner>
      )}
      {loaded.storedDataError && (
        <s-banner tone="critical">{loaded.storedDataError}</s-banner>
      )}

      {!blocked && (
        <SpecForm
          key={JSON.stringify([loaded.values, refused?.submitted ?? null])}
          initial={initial}
          stored={loaded.values}
          ratingChoices={loaded.ratingChoices}
          storedRating={loaded.storedRating}
          ratingOutdated={loaded.ratingOutdated}
          minGrams={loaded.minGrams}
          maxGrams={loaded.maxGrams}
          errors={errors}
        />
      )}
    </s-page>
  );
}

export const headers: HeadersFunction = (args) => boundary.headers(args);