/**
 * Error-red border for form controls marked `aria-invalid="true"` (set by
 * FormControl when the field has an error). Hover keeps it red so the error
 * does not flash away under the pointer. Used by the shared SelectTrigger
 * (so every select, including bare ones inside field arrays, gets it) and
 * by ComboboxField's button trigger (#1005).
 */
export const INVALID_BORDER_CLASSES =
  'aria-[invalid=true]:border-status-error-default aria-[invalid=true]:hover:border-status-error-default';
