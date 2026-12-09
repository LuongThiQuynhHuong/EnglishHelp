import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';
import { Text } from 'react-native-paper';

import { splitHighlights } from '@/shared/utils/highlight';
import { colors, typography } from '@/theme/tokens';

interface HighlightedTextProps {
  text: string;
  /** The search term; every case-insensitive occurrence is emphasized. */
  query: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}

/** Text with the search term marked, so the user sees why a result matched. */
export function HighlightedText({ text, query, style, numberOfLines }: HighlightedTextProps) {
  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {splitHighlights(text, query).map((segment, index) =>
        segment.match ? (
          // Segments never reorder, so the index is a stable key.
          <Text key={index} style={styles.match}>
            {segment.text}
          </Text>
        ) : (
          segment.text
        ),
      )}
    </Text>
  );
}

const styles = StyleSheet.create({
  match: { backgroundColor: colors.primarySubtle, fontWeight: typography.fontWeight.semibold },
});
