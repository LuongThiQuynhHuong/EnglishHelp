import { createContext, use, useCallback, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { Snackbar } from 'react-native-paper';

import { SNACKBAR_DURATION_MS } from '@/config/constants';
import { colors } from '@/theme/tokens';

type SnackbarKind = 'success' | 'error';

interface SnackbarMessage {
  /** Already translated. */
  text: string;
  kind: SnackbarKind;
}

type ShowSnackbar = (text: string, kind?: SnackbarKind) => void;

const SnackbarContext = createContext<ShowSnackbar | null>(null);

/**
 * One app-wide snackbar for short confirmations ("“apple” was added.") and errors that have no
 * screen of their own to appear on. It survives navigation, so a screen can show a message and
 * go back in the same step.
 */
export function SnackbarProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<SnackbarMessage | null>(null);
  const show = useCallback<ShowSnackbar>((text, kind = 'success') => {
    setMessage({ text, kind });
  }, []);
  const dismiss = useCallback(() => {
    setMessage(null);
  }, []);
  const value = useMemo(() => show, [show]);

  return (
    <SnackbarContext value={value}>
      {children}
      <Snackbar
        visible={message !== null}
        onDismiss={dismiss}
        duration={SNACKBAR_DURATION_MS}
        style={message?.kind === 'error' ? styles.error : undefined}
      >
        {message?.text ?? ''}
      </Snackbar>
    </SnackbarContext>
  );
}

export function useSnackbar(): ShowSnackbar {
  const show = use(SnackbarContext);
  if (show === null) throw new Error('useSnackbar must be used inside <SnackbarProvider>');
  return show;
}

const styles = StyleSheet.create({
  error: { backgroundColor: colors.error },
});
