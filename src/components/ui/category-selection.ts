/**
 * Selection rule shared by the category pickers (CategoryMultiSelect and
 * InlineCategoryChecklist): a selected option is removed; an unselected one
 * is appended in click order unless `maxSelected` is already reached. Values
 * that are not in the current catalog (e.g. a retired tag) are kept. Returns
 * the same `value` array when nothing changes (limit reached), so callers can
 * skip a no-op onChange with `next !== value`.
 */
export function toggleLimitedSelection<T extends readonly string[]>(
  value: T,
  optionValue: string,
  maxSelected: number
): T | string[] {
  if (value.includes(optionValue)) {
    return value.filter((v) => v !== optionValue);
  }
  if (value.length >= maxSelected) return value;
  return [...value, optionValue];
}
