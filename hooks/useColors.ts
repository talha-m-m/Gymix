import { useContext } from 'react';
import { useColorScheme } from 'react-native';

import { AppDataContext } from '@/context/AppDataContext';
import colors from '@/constants/colors';

export function useColors() {
  const scheme = useColorScheme();
  const ctx = useContext(AppDataContext);

  const storedTheme = ctx?.store?.settings?.theme ?? 'system';
  const accentColor = ctx?.store?.settings?.accentColor ?? '#FF6B35';

  const effectiveScheme = storedTheme === 'system' ? scheme : storedTheme;
  const palette = effectiveScheme === 'dark' ? colors.dark : colors.light;

  return {
    ...palette,
    palette,
    primary: accentColor,
    tint: accentColor,
    accent: accentColor,
    isDark: effectiveScheme === 'dark',
    radius: colors.radius,
  };
}