const ISO_UTC = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/;

/**
 * Shows an API timestamp as `YYYY-MM-DD HH:mm UTC` (Q-5). It reads the digits
 * of the UTC string instead of building a Date, so the browser's time zone can
 * never shift the value. Anything that is not an ISO UTC timestamp is shown as is.
 */
export function formatUtc(iso: string): string {
  const match = ISO_UTC.exec(iso);
  return match ? `${match[1]} ${match[2]} UTC` : iso;
}
