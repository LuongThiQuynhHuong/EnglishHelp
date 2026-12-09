import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, HelperText, Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { IMAGE_UPLOAD } from '@/config/constants';
import { VocabularyImage } from '@/shared/components/VocabularyImage';
import { spacing } from '@/theme/tokens';

import { IMAGE_MAX_MB, toPickedImage, type ImageFileProblem } from '../imageFile';
import type { ImageChange } from '../types';

interface VocabularyImagePickerProps {
  /** The image already saved for this word (edit screen), or null. */
  currentImageUrl: string | null;
  value: ImageChange;
  onChange: (change: ImageChange) => void;
  /** Translated description of the preview. */
  alt: string;
  disabled?: boolean;
}

type PickerProblem = ImageFileProblem | 'permissionDenied' | 'pickFailed';

const PROBLEM_KEYS = {
  invalidType: 'vocabulary.image.invalidType',
  tooLarge: 'vocabulary.image.tooLarge',
  permissionDenied: 'vocabulary.image.permissionDenied',
  pickFailed: 'vocabulary.image.pickFailed',
} as const satisfies Record<PickerProblem, string>;

type Source = 'library' | 'camera';

/**
 * Choose (library or camera), preview, replace or remove a word's image. Nothing is uploaded
 * here: the picker only records the user's intent (`ImageChange`); the screen saves it after the
 * text is saved (hooks/useVocabularyMutations.ts).
 */
export function VocabularyImagePicker({
  currentImageUrl,
  value,
  onChange,
  alt,
  disabled = false,
}: VocabularyImagePickerProps) {
  const { t } = useTranslation();
  const [problem, setProblem] = useState<PickerProblem | null>(null);

  const shownUri =
    value.type === 'set' ? value.file.uri : value.type === 'remove' ? null : currentImageUrl;

  const pick = async (source: Source) => {
    setProblem(null);
    try {
      const permission =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setProblem('permissionDenied');
        return;
      }
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ['images'],
              quality: IMAGE_UPLOAD.cameraQuality,
            })
          : // No re-encoding for library images: the original type (PNG, GIF, …) is kept.
            await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });
      const [asset] = result.canceled ? [] : result.assets;
      if (asset === undefined) return;
      const picked = toPickedImage(asset, IMAGE_UPLOAD.cameraMimeType);
      if ('problem' in picked) setProblem(picked.problem);
      else onChange({ type: 'set', file: picked.image });
    } catch {
      setProblem('pickFailed');
    }
  };

  return (
    <View style={styles.container}>
      <Text variant="labelLarge">{t('vocabulary.image.label')}</Text>
      {shownUri !== null && <VocabularyImage uri={shownUri} alt={alt} />}
      <View style={styles.row}>
        <Button
          mode="outlined"
          icon="image-outline"
          disabled={disabled}
          onPress={() => void pick('library')}
        >
          {shownUri === null ? t('vocabulary.image.choose') : t('vocabulary.image.replace')}
        </Button>
        <Button
          mode="outlined"
          icon="camera-outline"
          disabled={disabled}
          onPress={() => void pick('camera')}
        >
          {t('vocabulary.image.takePhoto')}
        </Button>
        {shownUri !== null && (
          <Button
            mode="text"
            icon="delete-outline"
            disabled={disabled}
            onPress={() => {
              setProblem(null);
              // Discarding a new image on a word without a saved image means "no change".
              onChange(currentImageUrl === null ? { type: 'keep' } : { type: 'remove' });
            }}
          >
            {t('vocabulary.image.remove')}
          </Button>
        )}
      </View>
      {problem === null ? (
        <HelperText type="info" style={styles.helper}>
          {t('vocabulary.image.hint', { maxMb: IMAGE_MAX_MB })}
        </HelperText>
      ) : (
        <HelperText type="error" style={styles.helper}>
          {t(PROBLEM_KEYS[problem], { maxMb: IMAGE_MAX_MB })}
        </HelperText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  helper: { paddingHorizontal: 0 },
});
