import { DeleteOutlined } from '@ant-design/icons';
import { Button, Popconfirm } from 'antd';
import { useTranslation } from 'react-i18next';

interface ConfirmDeleteProps {
  /** Translated confirmation question, e.g. "Delete “apple”?". */
  title: string;
  /** Translated consequence, e.g. "This cannot be undone.". */
  description: string;
  onConfirm: () => void;
  loading?: boolean;
}

/** A danger "Delete" button that asks for confirmation first (spec: confirm before deletion). */
export function ConfirmDelete({
  title,
  description,
  onConfirm,
  loading = false,
}: ConfirmDeleteProps) {
  const { t } = useTranslation();

  return (
    <Popconfirm
      title={title}
      description={description}
      okText={t('common.delete')}
      cancelText={t('common.cancel')}
      okButtonProps={{ danger: true }}
      onConfirm={onConfirm}
    >
      <Button danger icon={<DeleteOutlined />} loading={loading}>
        {t('common.delete')}
      </Button>
    </Popconfirm>
  );
}
