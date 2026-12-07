export function productPagination(url: URL) {
  const params = url.searchParams;

  for (const name of ["after", "before"]) {
    if (params.getAll(name).length > 1) {
      throw new Error("Duplicate pagination parameter.");
    }

    if (params.has(name) && !params.get(name)?.trim()) {
      throw new Error("Empty cursor.");
    }
  }

  const after = params.get("after");
  const before = params.get("before");

  if (after !== null && before !== null) {
    throw new Error("Use either after or before, not both.");
  }

  // Cursors are opaque. Preserve them exactly; do not decode or rewrite.
  if (before !== null) {
    return { first: null, after: null, last: 10, before };
  }

  return { first: 10, after, last: null, before: null };
}