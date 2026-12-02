import { DeleteOutlined, PictureOutlined } from '@ant-design/icons';
import { Button, Flex, Typography, Upload } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { IMAGE_UPLOAD } from '@/config/constants.ts';
import { dimensions, radius, spacing } from '@/theme/tokens.ts';

import { IMAGE_MAX_MB, validateImageFile, type ImageFileProblem } from '../imageFile.ts';
import type { ImageChange } from '../types.ts';

interface VocabularyImagePickerProps {
  /** The image already saved for this word (edit page), or null. */
  currentImageUrl: string | null;
  value: ImageChange;
  onChange: (change: ImageChange) => void;
  /** Translated alt text for the preview. */
  alt: string;
}

const PROBLEM_KEYS: Record<
  ImageFileProblem,
  'vocabulary.image.invalidType' | 'vocabulary.image.tooLarge'
> = {
  invalidType: 'vocabulary.image.invalidType',
  tooLarge: 'vocabulary.image.tooLarge',
};

/**
 * Choose, preview, replace or remove a word's image. Nothing is uploaded here: the picker only
 * records the user's intent (`ImageChange`); the page saves it after the text is saved.
 * The preview of a newly chosen file uses a temporary object URL, released when it changes.
 */
export function VocabularyImagePicker({
  currentImageUrl,
  value,
  onChange,
  alt,
}: VocabularyImagePickerProps) {
  const { t } = useTranslation();
  const [problem, setProblem] = useState<ImageFileProblem | null>(null);

  const newFileUrl = useMemo(
    () => (value.type === 'set' ? URL.createObjectURL(value.file) : null),
    [value],
  );
  useEffect(
    () => () => {
      if (newFileUrl !== null) URL.revokeObjectURL(newFileUrl);
    },
    [newFileUrl],
  );

  const shownUrl =
    value.type === 'set' ? newFileUrl : value.type === 'remove' ? null : currentImageUrl;

  return (
    <Flex vertical gap={spacing.xs}>
      {shownUrl !== null && (
        <img
          src={shownUrl}
          alt={alt}
          style={{
            maxWidth: dimensions.imagePreviewMaxWidth,
            maxHeight: dimensions.imagePreviewMaxHeight,
            width: 'fit-content',
            borderRadius: radius.md,
            objectFit: 'contain',
          }}
        />
      )}
      <Flex gap={spacing.xs} wrap>
        <Upload
          accept={IMAGE_UPLOAD.acceptedTypes.join(',')}
          showUploadList={false}
          maxCount={1}
          beforeUpload={(file) => {
            const found = validateImageFile(file);
            setProblem(found);
            if (found === null) onChange({ type: 'set', file });
            // Never let antd upload by itself; the page saves the image after the word.
            return Upload.LIST_IGNORE;
          }}
        >
          <Button icon={<PictureOutlined />}>
            {shownUrl === null ? t('vocabulary.image.choose') : t('vocabulary.image.replace')}
          </Button>
        </Upload>
        {shownUrl !== null && (
          <Button
            icon={<DeleteOutlined />}
            onClick={() => {
              setProblem(null);
              // Discarding a new file on a word without a saved image means "no change".
              onChange(currentImageUrl === null ? { type: 'keep' } : { type: 'remove' });
            }}
          >
            {t('vocabulary.image.remove')}
          </Button>
        )}
      </Flex>
      {problem === null ? (
        <Typography.Text type="secondary">
          {t('vocabulary.image.hint', { maxMb: IMAGE_MAX_MB })}
        </Typography.Text>
      ) : (
        <Typography.Text type="danger" role="alert">
          {t(PROBLEM_KEYS[problem], { maxMb: IMAGE_MAX_MB })}
        </Typography.Text>
      )}
    </Flex>
  );
}
