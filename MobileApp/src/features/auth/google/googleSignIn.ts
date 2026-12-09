import type * as GoogleSigninLibrary from '@react-native-google-signin/google-signin';
import { TurboModuleRegistry } from 'react-native';

import { env } from '@/config/env';

/**
 * Name the library registers its native module under (its `spec/NativeGoogleSignin.ts`). Expo Go
 * does not contain it, so its absence means "running in Expo Go": the button is hidden there.
 */
const NATIVE_MODULE_NAME = 'RNGoogleSignin';

type GoogleSigninModule = Pick<
  typeof GoogleSigninLibrary,
  'GoogleSignin' | 'statusCodes' | 'isErrorWithCode'
>;

/** Why Google could not produce an ID token (each has its own message in `auth.google.*`). */
export type GoogleSignInFailure = 'playServices' | 'noToken' | 'failed';

export class GoogleSignInError extends Error {
  readonly reason: GoogleSignInFailure;
  /** The library's or Google's own code, for the developer log only. */
  readonly code: string | undefined;

  constructor(reason: GoogleSignInFailure, code?: string) {
    super(`Google sign-in failed: ${reason}${code === undefined ? '' : ` (${code})`}`);
    this.name = 'GoogleSignInError';
    this.reason = reason;
    this.code = code;
  }
}

/** A token to send to `POST /auth/google`, or the person closed Google's account picker. */
export type GoogleIdTokenResult = { kind: 'token'; idToken: string } | { kind: 'cancelled' };

export interface GoogleSignInService {
  /** False without a Web client ID or without the native module (Expo Go). */
  readonly available: boolean;
  /** Opens Google's account picker. Throws GoogleSignInError; never call it when unavailable. */
  requestIdToken: () => Promise<GoogleIdTokenResult>;
}

interface GoogleSignInDeps {
  webClientId: string | undefined;
  hasNativeModule: () => boolean;
  /** Imported only when used: importing the library without its native module throws. */
  loadLibrary: () => Promise<GoogleSigninModule>;
}

export function createGoogleSignIn({
  webClientId,
  hasNativeModule,
  loadLibrary,
}: GoogleSignInDeps): GoogleSignInService {
  const available = webClientId !== undefined && hasNativeModule();
  let configured: Promise<GoogleSigninModule> | undefined;

  function library(clientId: string): Promise<GoogleSigninModule> {
    configured ??= loadLibrary().then((lib) => {
      // The Web client ID (not the Android one) makes the ID token's audience the backend's
      // GOOGLE_CLIENT_ID; Google matches this app to its Android client by package and SHA-1.
      lib.GoogleSignin.configure({ webClientId: clientId });
      return lib;
    });
    return configured;
  }

  async function requestIdToken(): Promise<GoogleIdTokenResult> {
    if (webClientId === undefined) throw new GoogleSignInError('failed', 'NOT_CONFIGURED');
    let lib: GoogleSigninModule;
    try {
      lib = await library(webClientId);
    } catch {
      configured = undefined; // let the next tap try again
      throw new GoogleSignInError('failed', 'LOAD_FAILED');
    }
    const { GoogleSignin, statusCodes, isErrorWithCode } = lib;
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const response = await GoogleSignin.signIn();
      if (response.type === 'cancelled') return { kind: 'cancelled' };
      const { idToken } = response.data;
      if (idToken === null) throw new GoogleSignInError('noToken');
      return { kind: 'token', idToken };
    } catch (error) {
      if (error instanceof GoogleSignInError) throw error;
      if (isErrorWithCode(error)) {
        if (error.code === statusCodes.SIGN_IN_CANCELLED) return { kind: 'cancelled' };
        if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
          throw new GoogleSignInError('playServices', error.code);
        }
        throw new GoogleSignInError('failed', error.code);
      }
      throw new GoogleSignInError('failed');
    } finally {
      // The session is the backend's cookie; forgetting the Google account here lets the next
      // sign-in (after Log out) choose an account again instead of reusing the last one.
      await GoogleSignin.signOut().catch(() => undefined);
    }
  }

  return { available, requestIdToken };
}

export const googleSignIn: GoogleSignInService = createGoogleSignIn({
  webClientId: env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  hasNativeModule: () => TurboModuleRegistry.get(NATIVE_MODULE_NAME) !== null,
  loadLibrary: () => import('@react-native-google-signin/google-signin'),
});
