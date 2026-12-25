/** Fields is an object whose values are not checked yet. */
export type Fields = Record<string, unknown>;

/** isFields says whether a value is an object with fields. */
export function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** messageOf gives the message of anything thrown. */
export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
