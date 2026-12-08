import { afterEach, describe, expect, it, vi } from "vitest";
import { logConfiguration } from "../src/configuration-log.js";

afterEach(() => vi.restoreAllMocks());

describe("bounded configuration logging", () => {
  it("preserves normal configuration", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const config = { example: 15 };
    logConfiguration("kit", config);

    expect(JSON.parse(log.mock.calls[0][0])).toEqual({
      rule: "kit",
      configuration: config,
    });
  });

  it("summarises oversized Unicode configuration within budget", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    logConfiguration("shipping", { text: "装".repeat(2000) });

    const message = log.mock.calls[0][0];
    expect(new TextEncoder().encode(message).length).toBeLessThan(1000);
    expect(JSON.parse(message)).toMatchObject({
      valid: true,
      configurationOmitted: "diagnostic size limit",
    });
  });

  it("logs invalid configuration as null", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    logConfiguration("kit", null);
    expect(JSON.parse(log.mock.calls[0][0]).configuration).toBeNull();
  });

  it("never propagates a logging failure", () => {
    vi.spyOn(console, "error").mockImplementation(() => {
      throw new Error("simulated logging failure");
    });
    expect(() => logConfiguration("kit", null)).not.toThrow();
  });
});
