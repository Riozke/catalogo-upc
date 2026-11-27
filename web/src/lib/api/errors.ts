export const FORBIDDEN_MESSAGE = "You are not allowed to do this.";
export const NETWORK_MESSAGE = "Cannot reach the server. Try again.";

interface ErrorBody {
  message?: unknown;
  errorId?: unknown;
}

// Nest answers { message: string | string[] }; validation errors are arrays.
function messageOf(body: unknown, fallback: string): string {
  const message = (body as ErrorBody | null)?.message;
  if (Array.isArray(message)) return message.join(", ");
  return typeof message === "string" && message ? message : fallback;
}

export function errorIdOf(body: unknown): string | undefined {
  const errorId = (body as ErrorBody | null)?.errorId;
  return typeof errorId === "string" && errorId ? errorId : undefined;
}

/**
 * The text shown for a failed response. A 403 is always the same sentence; a
 * 500 never shows technical detail, only the reference support can look up
 * (HU-BE-02 Q-5); the rest use the API's own message (400, 404, 409).
 */
export function describeError(status: number, body: unknown, statusText: string): string {
  if (status === 403) return FORBIDDEN_MESSAGE;
  if (status >= 500) {
    const errorId = errorIdOf(body);
    return errorId ? `Unexpected error (reference ${errorId})` : "Unexpected error";
  }
  return messageOf(body, statusText);
}
