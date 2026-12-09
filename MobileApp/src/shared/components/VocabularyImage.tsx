import { useState } from 'react';
import { Image, StyleSheet, View, type ImageStyle, type StyleProp } from 'react-native';
import { Icon } from 'react-native-paper';

import { colors, dimensions, radius } from '@/theme/tokens';

interface VocabularyImageProps {
  /** Absolute image URL from the API, or a local file URI for a picked image. */
  uri: string;
  /** Translated description for screen readers. */
  alt: string;
  style?: StyleProp<ImageStyle>;
}

/**
 * A word's picture. API images need the session cookie (GET /images/:key is owner-only); React
 * Native's Image uses the same native networking and cookie jar as fetch, so it sends it
 * (MobileApp/AI/Rules/networking-and-auth.md). If the image cannot load, a neutral placeholder is
 * shown instead of an empty box.
 */
export function VocabularyImage({ uri, alt, style }: VocabularyImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <View style={[styles.image, styles.placeholder, style]} accessibilityLabel={alt} accessible>
        <Icon source="image-off-outline" size={dimensions.iconSize.md} color={colors.secondary} />
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      accessibilityLabel={alt}
      accessible
      resizeMode="contain"
      style={[styles.image, style]}
      onError={() => {
        setFailed(true);
      }}
    />
  );
}

const styles = StyleSheet.create({
  image: {
    width: '100%',
    height: dimensions.imagePreviewHeight,
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
});
