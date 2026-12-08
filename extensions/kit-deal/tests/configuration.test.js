import { describe, expect, it } from "vitest";
import { validateConfiguration } from "../src/configuration.js";

function validConfiguration() {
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

describe("configuration validation", () => {
  it("accepts parsed settings without changing the input", () => {
    const input = validConfiguration();
    const original = structuredClone(input);
    const result = validateConfiguration(input);

    expect(result).toEqual(original);
    expect(input).toEqual(original);
    expect(result).not.toBe(input);
  });

  it("accepts a valid JSON string", () => {
    const input = validConfiguration();
    expect(validateConfiguration(JSON.stringify(input))).toEqual(input);
  });

  it("accepts merchant changes without changing validation code", () => {
    const input = validConfiguration();
    input.tiers[1].percentage = 15;
    input.shipping.maximumWeightGrams = 12000;

    expect(validateConfiguration(input)).toEqual(input);
  });

  it.each([
    ["missing", undefined],
    ["null", null],
    ["malformed JSON", "{bad json"],
    ["JSON null", "null"],
    ["array", []],
    ["number", 42],
    ["boolean", true],
  ])("rejects %s without throwing", (_label, input) => {
    expect(() => validateConfiguration(input)).not.toThrow();
    expect(validateConfiguration(input)).toBeNull();
  });

  const invalidCases = [
    ["150% discount", (c) => { c.tiers[1].percentage = 150; }],
    ["negative percentage", (c) => { c.tiers[0].percentage = -1; }],
    ["string percentage", (c) => { c.tiers[0].percentage = "5"; }],
    ["non-finite percentage", (c) => { c.tiers[1].percentage = Infinity; }],
    ["negative weight limit", (c) => { c.shipping.maximumWeightGrams = -1; }],
    ["word weight limit", (c) => { c.shipping.maximumWeightGrams = "ten"; }],
    ["negative subtotal", (c) => { c.shipping.minimumSubtotal = -1; }],
    ["non-finite subtotal", (c) => { c.shipping.minimumSubtotal = NaN; }],
    ["empty type list", (c) => { c.mainGearTypes = []; }],
    ["duplicate types", (c) => { c.mainGearTypes.push("Jacket"); }],
    ["blank type", (c) => { c.mainGearTypes[0] = ""; }],
    ["padded type", (c) => { c.mainGearTypes[0] = " Jacket"; }],
    ["unknown root field", (c) => { c.unexpected = true; }],
    ["unknown shipping field", (c) => { c.shipping.unexpected = true; }],
    ["unknown tier field", (c) => { c.tiers[0].unexpected = true; }],
    ["missing shipping field", (c) => { delete c.shipping.minimumSubtotal; }],
    ["missing root field", (c) => { delete c.tiers; }],
    ["empty tiers", (c) => { c.tiers = []; }],
    ["duplicate tier minimum", (c) => { c.tiers[1].minimumKinds = 2; }],
    ["fractional tier minimum", (c) => { c.tiers[0].minimumKinds = 1.5; }],
    ["zero tier minimum", (c) => { c.tiers[0].minimumKinds = 0; }],
    ["impossible tier minimum", (c) => { c.tiers[1].minimumKinds = 5; }],
    ["decreasing percentages", (c) => { c.tiers[1].percentage = 4; }],
    ["invalid currency format", (c) => { c.shipping.currencyCode = "zar"; }],
  ];

  it.each(invalidCases)("rejects %s", (_label, change) => {
    const input = validConfiguration();
    change(input);

    expect(() => validateConfiguration(input)).not.toThrow();
    expect(validateConfiguration(input)).toBeNull();
  });

  it("accepts zero boundary values", () => {
    const input = validConfiguration();
    input.tiers.forEach((tier) => { tier.percentage = 0; });
    input.shipping.minimumSubtotal = 0;
    input.shipping.maximumWeightGrams = 0;

    expect(validateConfiguration(input)).toEqual(input);
  });
});
