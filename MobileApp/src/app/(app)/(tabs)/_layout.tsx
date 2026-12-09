import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';

import { colors, dimensions } from '@/theme/tokens';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** The five main sections, in the WebApp menu's order (WebApp/AI/Rules/architecture.md#routes). */
const TABS = [
  { name: 'index', titleKey: 'navigation.home', icon: 'home' },
  { name: 'vocabulary', titleKey: 'navigation.vocabulary', icon: 'book-open-variant' },
  { name: 'review', titleKey: 'navigation.review', icon: 'cards' },
  { name: 'search', titleKey: 'navigation.search', icon: 'magnify' },
  { name: 'settings', titleKey: 'navigation.settings', icon: 'cog' },
] as const satisfies readonly { name: string; titleKey: `navigation.${string}`; icon: IconName }[];

const TAB_COLORS = { active: colors.primaryText, inactive: colors.textSecondary } as const;

export default function TabsLayout() {
  const { t } = useTranslation();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: TAB_COLORS.active,
        tabBarInactiveTintColor: TAB_COLORS.inactive,
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: t(tab.titleKey),
            // The icon gets the same colours as the label; the navigator's `color` argument is
            // typed as a generic ColorValue, which the icon component does not accept.
            tabBarIcon: ({ focused }) => (
              <MaterialCommunityIcons
                name={tab.icon}
                color={focused ? TAB_COLORS.active : TAB_COLORS.inactive}
                size={dimensions.iconSize.md}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
