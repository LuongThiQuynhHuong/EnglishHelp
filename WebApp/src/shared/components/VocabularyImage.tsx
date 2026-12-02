import { Image } from 'antd';

import { dimensions, radius } from '@/theme/tokens.ts';

interface VocabularyImageProps {
  src: string;
  /** Translated description, e.g. "Picture for “apple”". */
  alt: string;
}

/**
 * A word's demonstration image, served by the backend (GET /api/v1/images/:key). Click to
 * enlarge (antd preview). Loaded lazily so long lists never fetch off-screen images.
 */
export function VocabularyImage({ src, alt }: VocabularyImageProps) {
  return (
    <Image
      src={src}
      alt={alt}
      loading="lazy"
      style={{
        maxWidth: dimensions.imagePreviewMaxWidth,
        maxHeight: dimensions.imagePreviewMaxHeight,
        objectFit: 'contain',
        borderRadius: radius.md,
      }}
    />
  );
}
