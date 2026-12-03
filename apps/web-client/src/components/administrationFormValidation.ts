/** Input limits mirror the existing complaint and incident APIs. */
export function dossierTextError(value: string, label: string, minimum: number, maximum: number): string {
  if (value.trim().length < minimum) return `${label} cần ít nhất ${minimum} ký tự.`;
  if (value.length > maximum) return `${label} tối đa ${maximum} ký tự.`;
  return "";
}
