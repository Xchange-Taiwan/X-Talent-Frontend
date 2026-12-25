/**
 * Declarative click-tracking attributes for reservation buttons (X-Tracker
 * #1031). Spread the result onto the clicked element; `PageViewTracker`
 * resolves it into a `button_click` with `button_id`, `button_location`,
 * `feature: 'reservation'`, plus `source_role` and the BigQuery-only
 * `reservation_id` when known.
 *
 * These record clicks only. Accept / reject / cancel results are counted from
 * the database, never from these events (#950). Free text (reply message,
 * reason) is never attached.
 */
export interface ReservationClickContext {
  /** Which side clicked; omitted when the caller cannot tell. */
  sourceRole?: 'mentor' | 'mentee';
  /** Joins the click to the reservation row in BigQuery (§6.4). */
  reservationId?: string | number;
}

export type ReservationClickAttributes = Record<
  `data-analytics-${string}`,
  string
>;

export function reservationClickAttributes(
  buttonId: string,
  location: string,
  { sourceRole, reservationId }: ReservationClickContext = {}
): ReservationClickAttributes {
  const reservationIdValue =
    reservationId !== undefined && String(reservationId).trim()
      ? String(reservationId).trim()
      : undefined;

  return {
    'data-analytics-click': buttonId,
    'data-analytics-feature': 'reservation',
    'data-analytics-location': location,
    ...(sourceRole ? { 'data-analytics-param-source-role': sourceRole } : {}),
    ...(reservationIdValue
      ? { 'data-analytics-param-reservation-id': reservationIdValue }
      : {}),
  };
}
