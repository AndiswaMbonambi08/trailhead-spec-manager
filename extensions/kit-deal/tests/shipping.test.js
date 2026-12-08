import { describe, expect, it } from "vitest";
import { evaluateShipping } from "../src/shipping.js";

function line(amount = "2500.00", weight = 1000, weightUnit = "GRAMS") {
  return {
    quantity: 1,
    cost: { subtotalAmount: { amount, currencyCode: "ZAR" } },
    merchandise: {
      __typename: "ProductVariant",
      requiresShipping: true,
      weight,
      weightUnit,
      product: { isGiftCard: false },
    },
  };
}

function cart(lines = [line()]) {
  return {
    discount: {
      discountClasses: ["PRODUCT", "SHIPPING"],
      metafield: {
        jsonValue: {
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
        },
      },
    },
    cart: {
      lines,
      deliveryGroups: [{
        deliveryOptions: [
          { handle: "standard", deliveryMethodType: "SHIPPING" },
          { handle: "pickup", deliveryMethodType: "PICK_UP" },
        ],
      }],
    },
  };
}

describe("shipping calculation", () => {
  it("qualifies at R2500 with known weight", () => {
    expect(evaluateShipping(cart())).toEqual({
      optionHandles: ["standard"],
      subtotal: 2500,
      weightGrams: 1000,
    });
  });

  it.each(["300", "2499.99"])(
    "rejects subtotal %s using numeric comparison",
    (amount) => {
      expect(evaluateShipping(cart([line(amount)]))).toBeNull();
    },
  );

  it.each([
    [10000, "GRAMS", true],
    [10000.01, "GRAMS", false],
    [10, "KILOGRAMS", true],
    [11, "KILOGRAMS", false],
    [100, "OUNCES", true],
    [400, "OUNCES", false],
    [10, "POUNDS", true],
    [23, "POUNDS", false],
  ])("handles %s %s", (weight, unit, eligible) => {
    const result = evaluateShipping(cart([line("2500", weight, unit)]));
    expect(result !== null).toBe(eligible);
  });

  it("adds mixed units", () => {
    const input = cart([
      line("1250", 9, "KILOGRAMS"),
      line("1250", 1000, "GRAMS"),
    ]);
    expect(evaluateShipping(input)?.weightGrams).toBe(10000);
  });

  it("rejects the 9.5 kg tent plus 1 kg boots", () => {
    const input = cart([
      line("2000", 9500),
      line("500", 1000),
    ]);
    expect(evaluateShipping(input)).toBeNull();
  });

  it("multiplies weight by quantity, not the line subtotal", () => {
    const item = line("2500", 6000);
    item.quantity = 2;
    expect(evaluateShipping(cart([item]))).toBeNull();
  });

  it("does not multiply an already-totalled line subtotal", () => {
    const item = line("1500", 100);
    item.quantity = 2;
    expect(evaluateShipping(cart([item]))).toBeNull();
  });

  it.each([null, -1, Infinity, NaN, "1000"])(
    "rejects invalid physical weight %s",
    (weight) => {
      expect(evaluateShipping(cart([line("2500", weight)]))).toBeNull();
    },
  );

  it("rejects unknown weight units", () => {
    expect(evaluateShipping(cart([line("2500", 1, "TONNES")]))).toBeNull();
  });

  it.each([0, -1, 1.5, "2"])("rejects invalid quantity %s", (quantity) => {
    const item = line();
    item.quantity = quantity;
    expect(evaluateShipping(cart([item]))).toBeNull();
  });

  it.each(["", "ten", "-1", "Infinity", "2500oops"])(
    "rejects malformed money %s",
    (amount) => {
      expect(evaluateShipping(cart([line(amount)]))).toBeNull();
    },
  );

  it("counts digital merchandise value but not its weight", () => {
    const digital = line("2200", null);
    digital.merchandise.requiresShipping = false;

    expect(evaluateShipping(cart([line("300", 1000), digital])))
      .toMatchObject({ subtotal: 2500, weightGrams: 1000 });
  });

  it("does not grant shipping for an entirely digital cart", () => {
    const digital = line("2500", null);
    digital.merchandise.requiresShipping = false;
    expect(evaluateShipping(cart([digital]))).toBeNull();
  });

  it("excludes gift-card purchase value", () => {
    const giftCard = line("2500", null);
    giftCard.merchandise.product.isGiftCard = true;
    giftCard.merchandise.requiresShipping = false;

    expect(evaluateShipping(cart([line("300"), giftCard]))).toBeNull();
  });

  it("uses pre-discount line subtotals", () => {
    const item = line("2500");
    item.cost.totalAmount = { amount: "2250", currencyCode: "ZAR" };
    expect(evaluateShipping(cart([item]))?.subtotal).toBe(2500);
  });

  it("requires matching currency", () => {
    const item = line();
    item.cost.subtotalAmount.currencyCode = "USD";
    expect(evaluateShipping(cart([item]))).toBeNull();
  });

  it("leaves pickup-only options unchanged", () => {
    const input = cart();
    input.cart.deliveryGroups[0].deliveryOptions = [
      { handle: "pickup", deliveryMethodType: "PICK_UP" },
    ];
    expect(evaluateShipping(input)).toBeNull();
  });

  it("checks every group and returns shipping handles only", () => {
    const input = cart();
    input.cart.deliveryGroups.unshift({
      deliveryOptions: [
        { handle: "collect", deliveryMethodType: "PICK_UP" },
      ],
    });
    input.cart.deliveryGroups.push({
      deliveryOptions: [
        { handle: "express", deliveryMethodType: "SHIPPING" },
        { handle: "local", deliveryMethodType: "LOCAL" },
      ],
    });

    expect(evaluateShipping(input)?.optionHandles)
      .toEqual(["standard", "express"]);
  });

  it("includes all physical weight in a mixed-delivery cart", () => {
    expect(evaluateShipping(cart([
      line("1500", 6000),
      line("1500", 6000),
    ]))).toBeNull();
  });

  it("requires the shipping class", () => {
    const input = cart();
    input.discount.discountClasses = ["PRODUCT"];
    expect(evaluateShipping(input)).toBeNull();
  });

  it("reads changed merchant limits", () => {
    const input = cart([line("2500", 11000)]);
    input.discount.metafield.jsonValue.shipping.maximumWeightGrams = 12000;
    expect(evaluateShipping(input)?.weightGrams).toBe(11000);
  });

  it("fails closed for invalid configuration", () => {
    const input = cart();
    input.discount.metafield.jsonValue.shipping.maximumWeightGrams = "ten";
    expect(evaluateShipping(input)).toBeNull();
  });

  it("rejects unsupported merchandise", () => {
    const input = cart();
    input.cart.lines[0].merchandise = { __typename: "CustomProduct" };
    expect(evaluateShipping(input)).toBeNull();
  });

  it("does not mutate the cart", () => {
    const input = cart();
    const before = structuredClone(input);
    evaluateShipping(input);
    expect(input).toEqual(before);
  });

  it.each([undefined, null, {}, { cart: null }, cart([])])(
    "handles empty or incomplete input safely",
    (input) => {
      expect(() => evaluateShipping(input)).not.toThrow();
      expect(evaluateShipping(input)).toBeNull();
    },
  );
});
