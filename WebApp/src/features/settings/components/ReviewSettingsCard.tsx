import { SaveOutlined } from '@ant-design/icons';
import { useNotification } from '@refinedev/core';
import { Button, Card, Form, InputNumber, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { REVIEW_GROUP_SIZE } from '@/config/constants.ts';
import { getErrorMessage } from '@/shared/api/errorMessages.ts';
import { zodRule } from '@/shared/forms/zodRule.ts';
import { dimensions } from '@/theme/tokens.ts';

import { useUpdateSettings } from '../hooks/useSettings.ts';

/** Same rule as the backend; mirrored here for instant feedback. */
const groupSizeSchema = z.int().min(REVIEW_GROUP_SIZE.min).max(REVIEW_GROUP_SIZE.max);

interface FormValues {
  reviewGroupSize: number | null;
}

/** Review group size (5–200). Saving recalculates the "By group" review groups. */
export function ReviewSettingsCard({ reviewGroupSize }: { reviewGroupSize: number }) {
  const { t } = useTranslation();
  const { open } = useNotification();
  const update = useUpdateSettings();
  const [form] = Form.useForm<FormValues>();

  const save = ({ reviewGroupSize: value }: FormValues) => {
    if (value === null) return;
    update.mutate(
      { reviewGroupSize: value },
      {
        onSuccess: () => {
          open?.({ type: 'success', message: t('settings.review.saved', { size: value }) });
        },
        onError: (error) => {
          open?.({
            type: 'error',
            message: t('settings.review.saveFailed'),
            description: getErrorMessage(error),
          });
        },
      },
    );
  };

  return (
    <Card title={t('settings.review.title')}>
      <Typography.Paragraph type="secondary">
        {t('settings.review.description')}
      </Typography.Paragraph>
      <Form<FormValues>
        form={form}
        layout="inline"
        initialValues={{ reviewGroupSize }}
        onFinish={save}
      >
        <Form.Item
          name="reviewGroupSize"
          label={t('settings.review.groupSize')}
          rules={[zodRule(groupSizeSchema)]}
        >
          <InputNumber precision={0} style={{ width: dimensions.numberInputWidth }} />
        </Form.Item>
        <Form.Item>
          <Button
            type="primary"
            htmlType="submit"
            icon={<SaveOutlined />}
            loading={update.isPending}
          >
            {t('common.save')}
          </Button>
        </Form.Item>
      </Form>
    </Card>
  );
}
