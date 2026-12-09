import { createGoogleSignIn, GoogleSignInError } from './googleSignIn';

const WEB_CLIENT_ID = 'web-client.apps.googleusercontent.com';
const STATUS = {
  SIGN_IN_CANCELLED: 'CANCELLED',
  IN_PROGRESS: 'IN_PROGRESS',
  PLAY_SERVICES_NOT_AVAILABLE: 'NO_PLAY',
  SIGN_IN_REQUIRED: 'REQUIRED',
  NULL_PRESENTER: 'NULL_PRESENTER',
} as const;

function codeError(code: string): Error & { code: string } {
  return Object.assign(new Error(code), { code });
}

/** A fake of the library's surface the service uses; `signIn` decides each test's outcome. */
function fakeLibrary(signIn: jest.Mock) {
  const GoogleSignin = {
    configure: jest.fn(),
    hasPlayServices: jest.fn().mockResolvedValue(true),
    signIn,
    signOut: jest.fn().mockResolvedValue(null),
  };
  const lib = {
    GoogleSignin,
    statusCodes: STATUS,
    isErrorWithCode: (error: unknown): error is { code: string } =>
      error instanceof Error && 'code' in error,
  };
  return { lib, GoogleSignin };
}

/** `webClientId` is a parameter without a default: a default would replace an explicit undefined. */
function service(signIn: jest.Mock, webClientId: string | undefined) {
  const { lib, GoogleSignin } = fakeLibrary(signIn);
  const loadLibrary = jest.fn().mockResolvedValue(lib);
  const google = createGoogleSignIn({ webClientId, hasNativeModule: () => true, loadLibrary });
  return { google, GoogleSignin, loadLibrary };
}

const success = (idToken: string | null) =>
  jest.fn().mockResolvedValue({ type: 'success', data: { idToken } });

describe('createGoogleSignIn', () => {
  it('is available only with a Web client ID and the native module', () => {
    const loadLibrary = jest.fn();
    const make = (webClientId: string | undefined, native: boolean) =>
      createGoogleSignIn({ webClientId, hasNativeModule: () => native, loadLibrary }).available;

    expect(make(WEB_CLIENT_ID, true)).toBe(true);
    expect(make(undefined, true)).toBe(false);
    expect(make(WEB_CLIENT_ID, false)).toBe(false); // Expo Go
    expect(loadLibrary).not.toHaveBeenCalled();
  });

  it('returns the ID token, configures with the Web client ID once and forgets the account', async () => {
    const { google, GoogleSignin, loadLibrary } = service(success('id-token'), WEB_CLIENT_ID);

    await expect(google.requestIdToken()).resolves.toEqual({ kind: 'token', idToken: 'id-token' });
    await google.requestIdToken();

    expect(loadLibrary).toHaveBeenCalledTimes(1);
    expect(GoogleSignin.configure).toHaveBeenCalledTimes(1);
    expect(GoogleSignin.configure).toHaveBeenCalledWith({ webClientId: WEB_CLIENT_ID });
    expect(GoogleSignin.hasPlayServices).toHaveBeenCalledWith({
      showPlayServicesUpdateDialog: true,
    });
    expect(GoogleSignin.signOut).toHaveBeenCalledTimes(2);
  });

  it('reports a closed account picker as cancelled, from the response or the error code', async () => {
    const byResponse = service(
      jest.fn().mockResolvedValue({ type: 'cancelled', data: null }),
      WEB_CLIENT_ID,
    );
    await expect(byResponse.google.requestIdToken()).resolves.toEqual({ kind: 'cancelled' });

    const byCode = service(
      jest.fn().mockRejectedValue(codeError(STATUS.SIGN_IN_CANCELLED)),
      WEB_CLIENT_ID,
    );
    await expect(byCode.google.requestIdToken()).resolves.toEqual({ kind: 'cancelled' });
  });

  it.each([
    [
      'missing Play services',
      codeError(STATUS.PLAY_SERVICES_NOT_AVAILABLE),
      'playServices',
      'NO_PLAY',
    ],
    ["Google's own code (e.g. DEVELOPER_ERROR)", codeError('10'), 'failed', '10'],
    ['an error without a code', new Error('boom'), 'failed', undefined],
  ])('turns %s into a GoogleSignInError', async (_name, thrown, reason, code) => {
    const { google, GoogleSignin } = service(jest.fn().mockRejectedValue(thrown), WEB_CLIENT_ID);

    const error: unknown = await google.requestIdToken().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(GoogleSignInError);
    expect(error).toMatchObject({ reason, code });
    expect(GoogleSignin.signOut).toHaveBeenCalled();
  });

  it('fails with noToken when Google returns no ID token', async () => {
    const { google } = service(success(null), WEB_CLIENT_ID);
    await expect(google.requestIdToken()).rejects.toMatchObject({ reason: 'noToken' });
  });

  it('fails without a Web client ID, without loading the library', async () => {
    const { google, loadLibrary } = service(success('id-token'), undefined);
    await expect(google.requestIdToken()).rejects.toMatchObject({
      reason: 'failed',
      code: 'NOT_CONFIGURED',
    });
    expect(loadLibrary).not.toHaveBeenCalled();
  });

  it('retries loading the library after a failed load', async () => {
    const { lib } = fakeLibrary(success('id-token'));
    const loadLibrary = jest
      .fn()
      .mockRejectedValueOnce(new Error('no module'))
      .mockResolvedValue(lib);
    const google = createGoogleSignIn({
      webClientId: WEB_CLIENT_ID,
      hasNativeModule: () => true,
      loadLibrary,
    });

    await expect(google.requestIdToken()).rejects.toMatchObject({ code: 'LOAD_FAILED' });
    await expect(google.requestIdToken()).resolves.toEqual({ kind: 'token', idToken: 'id-token' });
    expect(loadLibrary).toHaveBeenCalledTimes(2);
  });

  it('ignores a failing Google sign-out', async () => {
    const { google, GoogleSignin } = service(success('id-token'), WEB_CLIENT_ID);
    GoogleSignin.signOut.mockRejectedValue(new Error('offline'));
    await expect(google.requestIdToken()).resolves.toEqual({ kind: 'token', idToken: 'id-token' });
  });
});
