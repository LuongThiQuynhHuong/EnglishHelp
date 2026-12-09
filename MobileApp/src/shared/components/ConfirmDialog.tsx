import { Button, Dialog, Portal, Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { colors } from '@/theme/tokens';

interface ConfirmDialogProps {
  visible: boolean;
  /** Translated question, e.g. "Delete “apple”?". */
  title: string;
  /** Translated consequence, e.g. "This cannot be undone.". */
  description: string;
  /** Translated label of the confirm button. */
  confirmLabel: string;
  /** Translated label of the cancel button; defaults to "Cancel". */
  cancelLabel?: string;
  onConfirm: () => void;
  onDismiss: () => void;
  /** Destructive actions color the confirm button as an error. */
  destructive?: boolean;
  loading?: boolean;
}

/** Asks before a destructive or hard-to-undo action (MobileApp/AI/Rules/ui-theme.md). */
export function ConfirmDialog({
  visible,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onDismiss,
  destructive = false,
  loading = false,
}: ConfirmDialogProps) {
  const { t } = useTranslation();
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={loading ? undefined : onDismiss}>
        <Dialog.Title>{title}</Dialog.Title>
        <Dialog.Content>
          <Text variant="bodyMedium">{description}</Text>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss} disabled={loading}>
            {cancelLabel ?? t('common.cancel')}
          </Button>
          <Button
            onPress={onConfirm}
            loading={loading}
            disabled={loading}
            textColor={destructive ? colors.error : undefined}
          >
            {confirmLabel}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}
