import { Button, Card, Flex, Form, Input, type ButtonProps, type FormProps } from 'antd';
import { useTranslation } from 'react-i18next';

import { VOCABULARY_LIMITS } from '@/config/constants.ts';
import { zodRule } from '@/shared/forms/zodRule.ts';
import { spacing } from '@/theme/tokens.ts';

import type { VocabularyFormValues } from '../types.ts';
import { vocabularyFormSchema } from '../vocabularySchema.ts';

interface VocabularyFormProps {
  /** From Refine's antd `useForm`: wires submit, initial values and server-side field errors. */
  formProps: FormProps<VocabularyFormValues>;
  saveButtonProps: ButtonProps;
  onCancel: () => void;
}

const { shape } = vocabularyFormSchema;
const TEXTAREA_ROWS = { minRows: 2, maxRows: 6 };

/** Create/edit form for a word. Presentational: data loading and saving live in the pages. */
export function VocabularyForm({ formProps, saveButtonProps, onCancel }: VocabularyFormProps) {
  const { t } = useTranslation();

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
