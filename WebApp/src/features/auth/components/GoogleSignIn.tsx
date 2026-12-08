import { useLogin } from '@refinedev/core';
import { Alert, Divider } from 'antd';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { env } from '@/config/env.ts';
import { toSupportedLanguage } from '@/i18n/languages.ts';
import { spacing } from '@/theme/tokens.ts';

import type { GoogleLoginParams } from '../authProvider.ts';
import { renderGoogleButton } from '../googleIdentity.ts';

/**
 * "Continue with Google" for the login and register pages. Registering and signing in are one
 * action with Google: the server creates the account on first use. Renders nothing when no
 * client ID is configured (VITE_GOOGLE_CLIENT_ID), so the app works without Google set up.
 */
export function GoogleSignIn() {
  const clientId = env.VITE_GOOGLE_CLIENT_ID;
  return clientId === undefined ? null : <GoogleButton clientId={clientId} />;
}

function GoogleButton({ clientId }: { clientId: string }) {
  const { t, i18n } = useTranslation();
  const { mutate: login, isPending } = useLogin<GoogleLoginParams>();
  const containerRef = useRef<HTMLDivElement>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const language = toSupportedLanguage(i18n.language);

  // The button is drawn once per language, not once per render: the callback it holds must stay
  // valid, so it calls the latest `login` through this ref.
  const loginRef = useRef(login);
  useEffect(() => {
    loginRef.current = login;
  }, [login]);

  useEffect(() => {
    const container = containerRef.current;
    if (container === null) return undefined;

    // Aborted on cleanup. React (StrictMode in development) can clean up and run this effect
    // again before Google's script has loaded; the cancelled run must not draw a button.
    const cancelled = new AbortController();
    let teardown: (() => void) | undefined;
    renderGoogleButton({
      clientId,
      container,
      language,
      onCredential: (credential) => {
        loginRef.current({ credential });
      },
      signal: cancelled.signal,
    }).then(
      (remove) => {
        if (cancelled.signal.aborted) {
          remove();
          return;
        }
        teardown = remove;
        setLoadFailed(false);
      },
      () => {
        if (!cancelled.signal.aborted) setLoadFailed(true);
      },
    );

    return () => {
      cancelled.abort();
      teardown?.();
    };
  }, [clientId, language]);

  return (
    <>
      <Divider plain>{t('auth.google.or')}</Divider>
      <div
        ref={containerRef}
        style={{
          width: '100%',
          display: 'flex',
          justifyContent: 'center',
          // Google's button cannot be disabled: ignore clicks while a sign-in is in progress.
          pointerEvents: isPending ? 'none' : 'auto',
          opacity: isPending ? 0.6 : 1,
        }}
      />
      {loadFailed && (
        <Alert
          type="warning"
          showIcon
          message={t('auth.google.loadFailed')}
          style={{ marginTop: spacing.md }}
        />
      )}
    </>
  );
}
