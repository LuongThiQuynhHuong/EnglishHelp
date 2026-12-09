import { Linking, StyleSheet, View } from 'react-native';
import { Button } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { useSnackbar } from '@/providers/SnackbarProvider';
import { spacing } from '@/theme/tokens';

import { buildDictionaryUrl, DICTIONARY_IDS } from './dictionaryLinks';

/**
 * Oxford / Cambridge buttons for a word. They open the dictionary's own page in the phone's
 * browser; nothing is fetched or scraped. These are the only features that need internet access.
 */
export function DictionaryLinkButtons({ word }: { word: string }) {
  const { t } = useTranslation();
  const showSnackbar = useSnackbar();

  return (
    <View style={styles.row}>
      {DICTIONARY_IDS.map((dictionary) => (
        <Button
          key={dictionary}
          mode="outlined"
          icon="open-in-new"
          contentStyle={styles.reverse}
          accessibilityLabel={`${t(`dictionary.${dictionary}`)} (${t('dictionary.opensInBrowser')})`}
          onPress={() => {
            Linking.openURL(buildDictionaryUrl(dictionary, word)).catch(() => {
              showSnackbar(t('dictionary.openFailed'), 'error');
            });
          }}
        >
          {t(`dictionary.${dictionary}`)}
        </Button>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  reverse: { flexDirection: 'row-reverse' },
});
