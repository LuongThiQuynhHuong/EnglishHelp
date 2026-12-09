import { StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';

import { colors, dimensions, radius, spacing } from '@/theme/tokens';

interface StatTileProps {
  /** Translated label, e.g. "Total words". */
  label: string;
  /** Already formatted value. */
  value: string;
  icon?: string;
  iconColor?: string;
}

/** A number with its label, for dashboards and results. */
export function StatTile({ label, value, icon, iconColor = colors.textSecondary }: StatTileProps) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text variant="labelMedium" style={styles.label}>
        {label}
      </Text>
      <View style={styles.valueRow}>
        {icon !== undefined && (
          <Icon source={icon} size={dimensions.iconSize.md} color={iconColor} />
        )}
        <Text variant="headlineMedium">{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexGrow: 1,
    flexBasis: dimensions.statMinWidth,
    gap: spacing.xxs,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.white,
  },
  label: { color: colors.textSecondary },
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
