import { describe, expect, it } from "vitest";
import { evaluateKit } from "../src/kit.js";

function configuration() {
  return {
    mainGearTypes: ["Jacket", "Tent", "Boots", "Pack"],
    tiers: [
      { minimumKinds: 2, percentage: 5 },
      { minimumKinds: 3, percentage: 10 },
    ],
    shipping: {
      minimumSubtotal: 2500,
      maximumWeightGrams: 10000,
      currencyCode: "ZAR",
    },
  };
}

function cart(types) {
  return {
    discount: {
      discountClasses: ["PRODUCT", "SHIPPING"],
      metafield: { jsonValue: configuration() },
    },
    cart: {
      cost: { subtotalAmount: { currencyCode: "ZAR" } },
      lines: types.map((productType, index) => ({
        id: `line-${index}`,
        quantity: 1,
        merchandise: {
          __typename: "ProductVariant",
          product: { productType, isGiftCard: false },
        },
      })),
    },
  };
}

describe("kit calculation", () => {
  it.each([
    ["empty cart", []],
    ["one kind", ["Jacket"]],
    ["three jackets on separate lines", ["Jacket", "Jacket", "Jacket"]],
    ["accessories only", ["Accessory", "Accessory"]],
    ["one kind with accessories", ["Jacket", "Accessory"]],
  ])("returns nothing for %s", (_label, types) => {
    expect(evaluateKit(cart(types))).toBeNull();
  });

  it("does not count quantity as kinds", () => {
    const input = cart(["Jacket"]);
    input.cart.lines[0].quantity = 3;
    expect(evaluateKit(input)).toBeNull();
  });

  it("gives two kinds 5% on every main-gear line", () => {
    expect(evaluateKit(cart(["Jacket", "Tent", "Jacket"]))).toEqual({
      percentage: 5,
      kinds: 2,
      lineIds: ["line-0", "line-1", "line-2"],
    });
  });

  it("gives three kinds one 10% tier and excludes accessories", () => {
    expect(evaluateKit(cart(["Jacket", "Boots", "Pack", "Accessory"])))
      .toEqual({
        percentage: 10,
        kinds: 3,
        lineIds: ["line-0", "line-1", "line-2"],
      });
  });

  it("gives four kinds the upper tier", () => {
    expect(evaluateKit(cart(["Jacket", "Tent", "Boots", "Pack"])))
      .toMatchObject({ percentage: 10, kinds: 4 });
  });

  it("reads a changed 15% tier without code changes", () => {
    const input = cart(["Jacket", "Tent", "Boots"]);
    input.discount.metafield.jsonValue.tiers[1].percentage = 15;
    expect(evaluateKit(input)?.percentage).toBe(15);
  });

  it("reads the eligible type list from configuration", () => {
    const input = cart(["Coat", "Shelter"]);
    input.discount.metafield.jsonValue.mainGearTypes =
      ["Coat", "Shelter", "Footwear"];
    expect(evaluateKit(input)).toMatchObject({
      percentage: 5,
      kinds: 2,
    });
  });

  it("excludes gift cards even if their type matches", () => {
    const input = cart(["Jacket", "Tent"]);
    input.cart.lines[1].merchandise.product.isGiftCard = true;
    expect(evaluateKit(input)).toBeNull();
  });

  it("ignores non-variant merchandise", () => {
    const input = cart(["Jacket", "Tent"]);
    input.cart.lines[1].merchandise = { __typename: "CustomProduct" };
    expect(evaluateKit(input)).toBeNull();
  });

  it("matches product types exactly", () => {
    expect(evaluateKit(cart(["Jacket", "tent"]))).toBeNull();
  });

  it("requires the product discount class", () => {
    const input = cart(["Jacket", "Tent"]);
    input.discount.discountClasses = ["SHIPPING"];
    expect(evaluateKit(input)).toBeNull();
  });

  it("requires matching currency", () => {
    const input = cart(["Jacket", "Tent"]);
    input.cart.cost.subtotalAmount.currencyCode = "USD";
    expect(evaluateKit(input)).toBeNull();
  });

  it("returns nothing for a configured zero-percent tier", () => {
    const input = cart(["Jacket", "Tent"]);
    input.discount.metafield.jsonValue.tiers[0].percentage = 0;
    expect(evaluateKit(input)).toBeNull();
  });

  it("does not mutate the input", () => {
    const input = cart(["Jacket", "Tent", "Accessory"]);
    const before = structuredClone(input);
    evaluateKit(input);
    expect(input).toEqual(before);
  });

  it.each([undefined, null, {}, { cart: null }])(
    "handles incomplete input safely: %j",
    (input) => {
      expect(() => evaluateKit(input)).not.toThrow();
      expect(evaluateKit(input)).toBeNull();
    },
  );

  it("fails closed on invalid configuration", () => {
    const input = cart(["Jacket", "Tent"]);
    input.discount.metafield.jsonValue.tiers[0].percentage = 150;
    expect(evaluateKit(input)).toBeNull();
  });
});
