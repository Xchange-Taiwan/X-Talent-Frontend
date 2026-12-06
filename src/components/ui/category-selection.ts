/**
 * Selection rule shared by the category pickers (CategoryMultiSelect and
 * InlineCategoryChecklist): a selected option is removed; an unselected one
 * is appended in click order unless `maxSelected` is already reached. Values
 * that are not in the current catalog (e.g. a retired tag) are kept.
 */
export function toggleLimitedSelection(
  value: readonly string[],
  optionValue: string,
  maxSelected: number
): string[] {
  if (value.includes(optionValue)) {
    return value.filter((v) => v !== optionValue);
  }
  if (value.length >= maxSelected) return [...value];
  return [...value, optionValue];
}
