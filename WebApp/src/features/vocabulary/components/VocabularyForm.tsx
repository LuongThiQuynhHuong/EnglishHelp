import { Button, Card, Flex, Form, Input, Select, type ButtonProps, type FormProps } from 'antd';
import { useTranslation } from 'react-i18next';

import { VOCABULARY_LIMITS, WORD_CLASSES } from '@/config/constants.ts';
import { zodRule } from '@/shared/forms/zodRule.ts';
import { spacing } from '@/theme/tokens.ts';

import type { ImageChange, VocabularyFormValues } from '../types.ts';
import { vocabularyFormSchema } from '../vocabularySchema.ts';

import { VocabularyImagePicker } from './VocabularyImagePicker.tsx';

interface VocabularyFormProps {
  /** From Refine's antd `useForm`: wires submit, initial values and server-side field errors. */
  formProps: FormProps<VocabularyFormValues>;
  saveButtonProps: ButtonProps;
  onCancel: () => void;
  /** Image state lives in the page, because it is saved after the text. */
  image: {
    currentUrl: string | null;
    change: ImageChange;
    onChange: (change: ImageChange) => void;
  };
}

const { shape } = vocabularyFormSchema;
const TEXTAREA_ROWS = { minRows: 2, maxRows: 6 };

/** Create/edit form for a word. Presentational: data loading and saving live in the pages. */
export function VocabularyForm({
  formProps,
  saveButtonProps,
  onCancel,
  image,
}: VocabularyFormProps) {
  const { t } = useTranslation();
  // antd types the watched value as `string`, but it is undefined until the form has values
  // (first render, or while the edit page loads), so the fallback is needed at runtime.
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  const word = Form.useWatch('word', formProps.form) ?? '';
  const wordClassOptions = WORD_CLASSES.map((value) => ({
    value,
    label: t(`vocabulary.wordClass.${value}`),
  }));

  return (
    <Card>
      <Form<VocabularyFormValues> {...formProps} layout="vertical">
        <Form.Item
          name="word"
          label={t('vocabulary.fields.word')}
          rules={[zodRule(shape.word)]}
          required
        >
          <Input
            autoFocus
            maxLength={VOCABULARY_LIMITS.wordMax}
            showCount
            placeholder={t('vocabulary.placeholders.word')}
          />
        </Form.Item>
        <Form.Item
          name="wordClass"
          label={t('vocabulary.fields.wordClass')}
          rules={[zodRule(shape.wordClass)]}
          required
        >
          {/* Only 11 options, so no virtual scrolling: every option is a real element. */}
          <Select
            options={wordClassOptions}
            placeholder={t('vocabulary.placeholders.wordClass')}
            virtual={false}
          />
        </Form.Item>
        <Form.Item name="ipa" label={t('vocabulary.fields.ipa')} rules={[zodRule(shape.ipa)]}>
          <Input
            maxLength={VOCABULARY_LIMITS.ipaMax}
            showCount
            placeholder={t('vocabulary.placeholders.ipa')}
          />
        </Form.Item>
        <Form.Item
          name="vietnameseMeaning"
          label={t('vocabulary.fields.vietnameseMeaning')}
          rules={[zodRule(shape.vietnameseMeaning)]}
          required
        >
          <Input.TextArea
            autoSize={TEXTAREA_ROWS}
            maxLength={VOCABULARY_LIMITS.vietnameseMeaningMax}
            showCount
            placeholder={t('vocabulary.placeholders.vietnameseMeaning')}
          />
        </Form.Item>
        <Form.Item
          name="englishMeaning"
          label={t('vocabulary.fields.englishMeaning')}
          rules={[zodRule(shape.englishMeaning)]}
          required
        >
          <Input.TextArea
            autoSize={TEXTAREA_ROWS}
            maxLength={VOCABULARY_LIMITS.englishMeaningMax}
            showCount
            placeholder={t('vocabulary.placeholders.englishMeaning')}
          />
        </Form.Item>
        <Form.Item label={t('vocabulary.image.label')}>
          <VocabularyImagePicker
            currentImageUrl={image.currentUrl}
            value={image.change}
            onChange={image.onChange}
            alt={t('vocabulary.image.alt', { word })}
          />
        </Form.Item>
        <Flex gap={spacing.xs} wrap>
          <Button {...saveButtonProps} type="primary" htmlType="submit">
            {t('common.save')}
          </Button>
          <Button onClick={onCancel}>{t('common.cancel')}</Button>
        </Flex>
      </Form>
    </Card>
  );
}
