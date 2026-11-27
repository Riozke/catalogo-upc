// A one-shot message handed to the next screen (e.g. "Product created") during
// client-side navigation. It lives in memory only, so a refresh clears it.
// `peek` and `clear` are separate so a screen can show it from an effect that
// React may run twice in development without losing it.
let message: string | null = null;

export function setFlash(text: string): void {
  message = text;
}

export function peekFlash(): string | null {
  return message;
}

export function clearFlash(): void {
  message = null;
}
