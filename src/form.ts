/** Form gives the text of a form's field, without spaces around it. */
export type Form = (field: string) => string;

/** text checks what somebody wrote, or throws why it is wrong. */
export function text(value: string, what: string, longest: number): string {
  if (value === "" || value.length > longest) {
    throw new RangeError(`${what} must have 1 to ${longest} characters`);
  }
  return value;
}

/** whole reads a whole number, or throws why it is wrong. */
export function whole(
  value: string,
  what: string,
  min: number,
  max: number,
): number {
  const number = Number(value);
  if (!/^\d+$/.test(value) || number < min || number > max) {
    throw new RangeError(
      `${what} must be a whole number from ${min} to ${max}`,
    );
  }
  return number;
}
