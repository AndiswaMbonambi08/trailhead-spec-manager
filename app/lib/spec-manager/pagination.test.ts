import test from "node:test";
import assert from "node:assert/strict";
import { productPagination } from "./pagination.ts";

function page(query = "") {
  return productPagination(new URL(`https://example.test/app${query}`));
}

test("initial page requests ten products", () => {
  assert.deepEqual(page(), {
    first: 10, after: null, last: null, before: null,
  });
});

test("next page uses first and after", () => {
  assert.deepEqual(page("?after=end-cursor"), {
    first: 10, after: "end-cursor", last: null, before: null,
  });
});

test("previous page uses last and before", () => {
  assert.deepEqual(page("?before=start-cursor"), {
    first: null, after: null, last: 10, before: "start-cursor",
  });
});

test("rejects conflicting cursors", () => {
  assert.throws(() => page("?after=a&before=b"));
});

test("rejects duplicate and empty cursor parameters", () => {
  for (const query of [
    "?after=a&after=b",
    "?before=a&before=b",
    "?after=",
    "?before=%20",
  ]) {
    assert.throws(() => page(query));
  }
});

test("preserves opaque cursors and ignores embedded-app URL context", () => {
  const cursor = "opaque+/value==";
  const query = new URLSearchParams({
    after: cursor,
    host: "example-context",
    embedded: "1",
  });

  assert.equal(page(`?${query}`).after, cursor);
});