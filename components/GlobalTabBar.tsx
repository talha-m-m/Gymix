import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { usePathname, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useColors } from '@/hooks/useColors';

const TABS: { name: string; path: string; feather: string; sf: string; sfSelected: string }[] = [
  { name: 'Home', path: '/', feather: 'home', sf: 'house', sfSelected: 'house.fill' },
  { name: 'Plan', path: '/plan', feather: 'calendar', sf: 'calendar', sfSelected: 'calendar' },
  {
    name: 'Workout',
    path: '/workout',
    feather: 'activity',
    sf: 'figure.strengthtraining.traditional',
    sfSelected: 'figure.strengthtraining.traditional',
  },
  { name: 'Statistics', path: '/progress', feather: 'bar-chart-2', sf: 'chart.bar', sfSelected: 'chart.bar.fill' },
  { name: 'Settings', path: '/settings', feather: 'settings', sf: 'gearshape', sfSelected: 'gearshape.fill' },
];

function matchesTab(pathname: string, tabPath: string): boolean {
  if (tabPath === '/') return pathname === '/' || pathname === '/index';
  return pathname.startsWith(tabPath);
}

export function GlobalTabBar() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pathname = usePathname();

  const isIOS = Platform.OS === 'ios';
  const isWeb = Platform.OS === 'web';

  const barHeight = 56 + insets.bottom;

  function onPress(tabPath: string) {
    Haptics.selectionAsync();
    router.replace(tabPath as any);
  }

  return (
    <View
      style={[
        styles.bar,
        {
          height: barHeight,
          paddingBottom: insets.bottom,
          borderTopColor: colors.border,
          backgroundColor: isIOS ? 'transparent' : colors.background,
          borderTopWidth: isWeb ? 1 : 0,
        },
      ]}
      pointerEvents="box-none"
    >
      {isIOS && (
        <BlurView
          intensity={100}
          tint={colors.background === '#111218' ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
        />
      )}

      {TABS.map(tab => {
        const active = matchesTab(pathname, tab.path);
        const color = active ? colors.primary : colors.mutedForeground;

        return (
          <Pressable
            key={tab.path}
            style={styles.tab}
            onPress={() => onPress(tab.path)}
            accessibilityRole="button"
            accessibilityLabel={tab.name}
          >
            <View style={styles.iconWrap}>
              <Feather name={tab.feather as any} size={22} color={color} />
            </View>
            <Text style={[styles.label, { color }]}>{tab.name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'stretch',
    zIndex: 100,
    elevation: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrap: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
});
