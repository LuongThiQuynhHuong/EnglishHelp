import { randomUUID } from 'expo-crypto';

/**
 * A UUID v4 identifying one review session's submission (the backend's idempotency key).
 * Hermes has no `crypto.randomUUID`, so the native generator from expo-crypto is used.
 */
export function createSubmissionId(): string {
  return randomUUID();
}
