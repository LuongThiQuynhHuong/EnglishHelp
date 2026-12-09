/**
 * Lets the HTTP layer tell the app that the session ended (a protected request answered 401),
 * without httpClient knowing anything about navigation. The app registers ONE handler
 * (providers/AuthProvider.tsx); it signs out locally, which shows the sign-in screen.
 */
type UnauthorizedHandler = () => void;

let handler: UnauthorizedHandler | null = null;

/** Pass null to unregister (component unmount). */
export function setUnauthorizedHandler(next: UnauthorizedHandler | null): void {
  handler = next;
}

export function notifyUnauthorized(): void {
  handler?.();
}
