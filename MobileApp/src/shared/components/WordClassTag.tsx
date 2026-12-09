import { StyleSheet } from 'react-native';
import { Chip } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import type { WordClass } from '@/config/constants';
import { colors } from '@/theme/tokens';

/** A word's class ("Noun", "Phrasal verb"), translated from its API key. */
export function WordClassTag({ wordClass }: { wordClass: WordClass }) {
  const { t } = useTranslation();
  return (
    <Chip compact style={styles.chip} textStyle={styles.text}>
      {t(`vocabulary.wordClass.${wordClass}`)}
    </Chip>
  );
}

const styles = StyleSheet.create({
  chip: { alignSelf: 'flex-start', backgroundColor: colors.primarySubtle },
  text: { color: colors.text },
});
