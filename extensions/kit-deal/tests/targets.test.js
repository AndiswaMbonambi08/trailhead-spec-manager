import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cartLinesDiscountsGenerateRun } from
  "../src/cart_lines_discounts_generate_run.js";
import { cartDeliveryOptionsDiscountsGenerateRun } from
  "../src/cart_delivery_options_discounts_generate_run.js";

function cart() {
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
      cost: { subtotalAmount: { currencyCode: "ZAR" } },
      lines: ["Jacket", "Tent", "Boots", "Accessory"].map(
        (productType, index) => ({
          id: `line-${index}`,
          quantity: 1,
          cost: {
            subtotalAmount: {
              amount: "700.00",
              currencyCode: "ZAR",
            },
          },
          merchandise: {
            __typename: "ProductVariant",
            requiresShipping: true,
            weight: 1000,
            weightUnit: "GRAMS",
            product: { productType, isGiftCard: false },
          },
        }),
      ),
      deliveryGroups: [{
        deliveryOptions: [
          { handle: "standard", deliveryMethodType: "SHIPPING" },
          { handle: "collect", deliveryMethodType: "PICK_UP" },
        ],
      }],
    },
  };
}

describe("discount target outputs", () => {
  let log;

  beforeEach(() => {
    log = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns one product candidate targeting main gear only", () => {
    expect(cartLinesDiscountsGenerateRun(cart())).toEqual({
      operations: [{
        productDiscountsAdd: {
          candidates: [{
            message: "Kit deal: 10% off main gear (3 kinds)",
            targets: [
              { cartLine: { id: "line-0" } },
              { cartLine: { id: "line-1" } },
              { cartLine: { id: "line-2" } },
            ],
            value: { percentage: { value: 10 } },
          }],
          selectionStrategy: "FIRST",
        },
      }],
    });
  });

  it("returns shipping option targets, never pickup", () => {
    expect(cartDeliveryOptionsDiscountsGenerateRun(cart())).toEqual({
      operations: [{
        deliveryDiscountsAdd: {
          candidates: [{
            message: "Kit deal: free shipping",
            targets: [{ deliveryOption: { handle: "standard" } }],
            value: { percentage: { value: 100 } },
          }],
          selectionStrategy: "ALL",
        },
      }],
    });
  });

  it("updates the tier and customer message from configuration", () => {
    const input = cart();
    input.discount.metafield.jsonValue.tiers[1].percentage = 15;

    const candidate = cartLinesDiscountsGenerateRun(input)
      .operations[0].productDiscountsAdd.candidates[0];

    expect(candidate.value.percentage.value).toBe(15);
    expect(candidate.message).toBe(
      "Kit deal: 15% off main gear (3 kinds)",
    );
  });

  for (const [name, run] of [
    ["product", cartLinesDiscountsGenerateRun],
    ["shipping", cartDeliveryOptionsDiscountsGenerateRun],
  ]) {
    describe(name, () => {
      it.each([
        ["missing", undefined],
        ["malformed", "{not JSON"],
        ["empty object", {}],
        ["null", null],
      ])("returns no operations for %s configuration", (_label, config) => {
        const input = cart();
        input.discount.metafield.jsonValue = config;

        expect(() => run(input)).not.toThrow();
        expect(run(input)).toEqual({ operations: [] });
      });

      it("returns no operations for a 150% configuration", () => {
        const input = cart();
        input.discount.metafield.jsonValue.tiers[1].percentage = 150;
        expect(run(input)).toEqual({ operations: [] });
      });

      it("returns no operations for an empty cart", () => {
        const input = cart();
        input.cart.lines = [];
        expect(run(input)).toEqual({ operations: [] });
      });

      it("handles missing input without throwing", () => {
        expect(() => run(undefined)).not.toThrow();
        expect(run(undefined)).toEqual({ operations: [] });
      });

      it("logs the validated configuration without customer fields", () => {
        const input = cart();
        input.cart.buyerIdentity = { email: "private@example.invalid" };

        run(input);

        const entry = JSON.parse(log.mock.calls[0][0]);
        expect(entry.configuration).toEqual(
          input.discount.metafield.jsonValue,
        );
        expect(log.mock.calls[0][0]).not.toContain(
          "private@example.invalid",
        );
        expect(new TextEncoder().encode(log.mock.calls[0][0]).length)
          .toBeLessThan(1000);
      });
    });
  }
});
