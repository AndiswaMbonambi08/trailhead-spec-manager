import { logConfiguration } from "./configuration-log.js";
import { evaluateKit } from "./kit.js";
import { validateConfiguration } from "./configuration.js";

/**
 * @param {import("../generated/api").CartInput} input
 * @returns {import("../generated/api").CartLinesDiscountsGenerateRunResult}
 */
export function cartLinesDiscountsGenerateRun(input) {
  const config = validateConfiguration(
    input?.discount?.metafield?.jsonValue,
  );

  logConfiguration("kit", config);

  const result = evaluateKit(input);

  if (!result) {
    return { operations: [] };
  }

  return {
    operations: [{
      productDiscountsAdd: {
        candidates: [{
          message:
            `Kit deal: ${result.percentage}% off main gear ` +
            `(${result.kinds} kinds)`,
          targets: result.lineIds.map((id) => ({
            cartLine: { id },
          })),
          value: {
            percentage: { value: result.percentage },
          },
        }],
        selectionStrategy: "FIRST",
      },
    }],
  };
}
