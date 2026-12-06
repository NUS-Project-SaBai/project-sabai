/** Upper-cases the first character and leaves the rest as-is: "female" → "Female". */
export function capitalise(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
