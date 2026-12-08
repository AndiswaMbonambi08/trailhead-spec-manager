/**
 * ASCII JSON keeps string length equal to its UTF-8 byte length.
 * This limit is a diagnostic budget, not a promotional setting.
 */
export function logConfiguration(rule, configuration) {
  try {
    const entry = JSON.stringify({ rule, configuration }).replace(
      /[\u007f-\uffff]/g,
      (character) =>
        "\\u" + character.charCodeAt(0).toString(16).padStart(4, "0"),
    );

    console.error(
      entry.length <= 800
        ? entry
        : JSON.stringify({
            rule,
            valid: configuration !== null,
            configurationOmitted: "diagnostic size limit",
          }),
    );
  } catch {
    // Diagnostics must never interrupt discount evaluation.
  }
}
