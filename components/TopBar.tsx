import { Feather } from '@expo/vector-icons';
import { usePathname, useRouter } from 'expo-router';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function TopBar({ showBack }: { showBack?: boolean }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const isProfile = usePathname() === '/profile';

  const topPadding = Platform.OS === 'web' ? 20 : insets.top + 10;

  return (
    <View style={[styles.container, { paddingTop: topPadding, backgroundColor: colors.background }]}>
      <View style={styles.row}>
        {showBack && (
          <Pressable accessibilityLabel="Back" accessibilityRole="button"
            onPress={() => router.canGoBack() ? router.back() : router.replace('/')} style={styles.backBtn} hitSlop={12}>
            <Feather name="chevron-left" size={28} color={colors.foreground} />
          </Pressable>
        )}

        <Pressable
          style={styles.logoGroup}
          disabled={isProfile}
          accessibilityLabel={isProfile ? undefined : 'Open profile'}
          onPress={() => router.push('/profile')}
          hitSlop={12}
        >
          <View style={[styles.logo, { backgroundColor: colors.primary }]}>
            <Feather name="user" size={22} color="#fff" />
          </View>
          <View style={styles.textGroup}>
            <Text style={[styles.date, { color: colors.mutedForeground }]}>
              {formatDate(new Date())}
            </Text>
            <Text style={[styles.title, { color: colors.foreground }]}>Gymix</Text>
          </View>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    zIndex: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    marginLeft: -8,
    marginRight: -4,
  },
  logoGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  logo: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  textGroup: {
    justifyContent: 'center',
  },
  date: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.6,
    marginTop: -1,
  },
});
