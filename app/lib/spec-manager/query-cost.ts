// Logs the cost Shopify reports for a response. Nothing is guessed: if the
// response has no cost extension, nothing is logged.
export function logQueryCost(label: string, response: unknown): void {
  if (!response || typeof response !== "object") return;

  const extensions = (response as { extensions?: unknown }).extensions;
  if (!extensions || typeof extensions !== "object") return;

  const cost = (extensions as { cost?: unknown }).cost;
  if (!cost || typeof cost !== "object") return;

  console.info(`Spec Manager query cost: ${label}`, cost);
}