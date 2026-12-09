import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import { Button, Card, Text } from 'react-native-paper';
import { z } from 'zod';

import { REVIEW_GROUP_SIZE } from '@/config/constants';
import { useSnackbar } from '@/providers/SnackbarProvider';
import { FormTextInput } from '@/shared/components/FormTextInput';
import { applyServerFieldErrors, zodFormResolver } from '@/shared/forms/zodFormResolver';
import { colors, spacing } from '@/theme/tokens';

import { useUpdateSettings } from '../hooks/useSettings';

/**
 * Same rule as the backend (a whole number from 5 to 200), mirrored for instant feedback. The
 * input holds text, so it is checked as digits first and then as a number.
 */
const reviewSettingsSchema = z.object({
  reviewGroupSize: z
    .string()
    .trim()
    .min(1)
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.int().min(REVIEW_GROUP_SIZE.min).max(REVIEW_GROUP_SIZE.max)),
});

type FormInput = z.input<typeof reviewSettingsSchema>;
type FormOutput = z.output<typeof reviewSettingsSchema>;

/** Review group size. Saving recalculates the "By group" review groups. */
export function ReviewSettingsCard({ reviewGroupSize }: { reviewGroupSize: number }) {
  const { t } = useTranslation();
  const showSnackbar = useSnackbar();
  const update = useUpdateSettings();
  const { control, handleSubmit, setError } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodFormResolver(reviewSettingsSchema),
    defaultValues: { reviewGroupSize: String(reviewGroupSize) },
  });

  const save = handleSubmit(({ reviewGroupSize: size }) => {
    update.mutate(
      { reviewGroupSize: size },
      {
        onSuccess: () => {
          showSnackbar(t('settings.review.saved', { size }));
        },
        onError: (error) => {
          if (!applyServerFieldErrors(error, ['reviewGroupSize'], setError)) {
            showSnackbar(t('settings.review.saveFailed'), 'error');
          }
        },
      },
    );
  });

  return (
    <Card>
      <Card.Title title={t('settings.review.title')} titleVariant="titleMedium" />
      <Card.Content style={styles.content}>
        <Text variant="bodyMedium" style={styles.description}>
          {t('settings.review.description')}
        </Text>
        <FormTextInput
          control={control}
          name="reviewGroupSize"
          label={t('settings.review.groupSize')}
          keyboardType="number-pad"
          returnKeyType="done"
          onSubmitEditing={() => void save()}
        />
      </Card.Content>
      <Card.Actions>
        <Button
          mode="contained"
          icon="content-save"
          loading={update.isPending}
          disabled={update.isPending}
          onPress={() => void save()}
        >
          {t('common.save')}
        </Button>
      </Card.Actions>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.sm },
  description: { color: colors.textSecondary },
});
