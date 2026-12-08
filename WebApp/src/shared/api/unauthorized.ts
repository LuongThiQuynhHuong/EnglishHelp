/**
 * Lets the HTTP layer tell the app that the session ended (a protected request answered 401),
 * without httpClient knowing anything about routing or Refine. The app registers ONE handler
 * (features/auth/components/UnauthorizedRedirect.tsx); it signs out locally and shows the login.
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
