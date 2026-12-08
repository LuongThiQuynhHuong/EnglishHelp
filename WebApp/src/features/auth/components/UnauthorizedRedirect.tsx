import { useLogout } from '@refinedev/core';
import { useEffect, useRef } from 'react';

import { setUnauthorizedHandler } from '@/shared/api/unauthorized.ts';

/**
 * Renders nothing. When any protected request answers 401 (the session expired or was ended
 * elsewhere), signs out locally and goes to the login page. Several requests can fail at once,
 * so only the first one starts the sign-out.
 */
export function UnauthorizedRedirect() {
  const { mutate: logout } = useLogout();
  const signingOut = useRef(false);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (signingOut.current) return;
      signingOut.current = true;
      logout(undefined, {
        onSettled: () => {
          signingOut.current = false;
        },
      });
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [logout]);

  return null;
}
