import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from 'react-native-paper';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';

import { VOCABULARY_LIMITS } from '@/config/constants';
import { getErrorMessage } from '@/shared/api/errorMessages';
import { FormError } from '@/shared/components/FormError';
import { FormTextInput } from '@/shared/components/FormTextInput';
import { applyServerFieldErrors, zodFormResolver } from '@/shared/forms/zodFormResolver';
import { spacing } from '@/theme/tokens';

import type { ImageChange, VocabularyFormValues } from '../types';
import { vocabularyFormSchema } from '../vocabularySchema';
import { VocabularyImagePicker } from './VocabularyImagePicker';
import { WordClassPicker } from './WordClassPicker';

type FormInput = z.input<typeof vocabularyFormSchema>;

const FIELDS = ['word', 'vietnameseMeaning', 'englishMeaning', 'wordClass', 'ipa'] as const;

interface VocabularyFormProps {
  /** Pre-filled values (edit screen); empty for a new word. */
  initialValues?: Partial<FormInput>;
  /** The saved image (edit screen), or null. */
  currentImageUrl?: string | null;
  /** Translated label of the submit button. */
  submitLabel: string;
  /** Translated headline shown above the button when saving fails. */
  failureTitle: string;
  /** Saves the word; rejects when the TEXT could not be saved. */
  onSubmit: (values: VocabularyFormValues, image: ImageChange) => Promise<void>;
}

/**
 * Create / edit form: text fields validated with the shared Zod schema (instant feedback), word
 * class chips, optional IPA and image. Backend field errors appear under their inputs; any other
 * failure appears above the button, and the typed values stay.
 */
export function VocabularyForm({
  initialValues,
  currentImageUrl = null,
  submitLabel,
  failureTitle,
  onSubmit,
}: VocabularyFormProps) {
  const { t } = useTranslation();
  const form = useForm<FormInput, unknown, VocabularyFormValues>({
    resolver: zodFormResolver(vocabularyFormSchema),
    defaultValues: {
      word: '',
      vietnameseMeaning: '',
      englishMeaning: '',
      ipa: '',
      ...initialValues,
    },
  });
  const [image, setImage] = useState<ImageChange>({ type: 'keep' });
  const [failure, setFailure] = useState<string | null>(null);
  const submitting = form.formState.isSubmitting;
  const word = useWatch({ control: form.control, name: 'word' });

  const submit = form.handleSubmit(async (values) => {
    setFailure(null);
    try {
      await onSubmit(values, image);
    } catch (error) {
      if (!applyServerFieldErrors(error, FIELDS, form.setError)) setFailure(getErrorMessage(error));
    }
  });

  return (
    <View style={styles.form}>
      <FormTextInput
        control={form.control}
        name="word"
        label={t('vocabulary.fields.word')}
        placeholder={t('vocabulary.placeholders.word')}
        maxLength={VOCABULARY_LIMITS.wordMax}
        autoCapitalize="none"
        disabled={submitting}
      />
      <WordClassPicker control={form.control} name="wordClass" disabled={submitting} />
      <FormTextInput
        control={form.control}
        name="ipa"
        label={t('vocabulary.fields.ipa')}
        placeholder={t('vocabulary.placeholders.ipa')}
        maxLength={VOCABULARY_LIMITS.ipaMax}
        autoCapitalize="none"
        autoCorrect={false}
        disabled={submitting}
      />
      <FormTextInput
        control={form.control}
        name="vietnameseMeaning"
        label={t('vocabulary.fields.vietnameseMeaning')}
        placeholder={t('vocabulary.placeholders.vietnameseMeaning')}
        maxLength={VOCABULARY_LIMITS.vietnameseMeaningMax}
        multiline
        disabled={submitting}
      />
      <FormTextInput
        control={form.control}
        name="englishMeaning"
        label={t('vocabulary.fields.englishMeaning')}
        placeholder={t('vocabulary.placeholders.englishMeaning')}
        maxLength={VOCABULARY_LIMITS.englishMeaningMax}
        multiline
        disabled={submitting}
      />
      <VocabularyImagePicker
        currentImageUrl={currentImageUrl}
        value={image}
        onChange={setImage}
        alt={t('vocabulary.image.alt', { word })}
        disabled={submitting}
      />
      {failure !== null && <FormError title={failureTitle} message={failure} />}
      <Button
        mode="contained"
        icon="content-save-outline"
        loading={submitting}
        disabled={submitting}
        onPress={() => void submit()}
      >
        {submitLabel}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.sm },
});
