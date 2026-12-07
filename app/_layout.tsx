import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StatusBar } from "expo-status-bar";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import React, { useEffect } from "react";
import { Platform, View, useColorScheme } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { GlobalTabBar } from "@/components/GlobalTabBar";
import { AppDataProvider, useAppData } from "@/context/AppDataContext";

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function ThemeBackground() {
  const systemScheme = useColorScheme();
  const { store } = useAppData();
  const storedTheme = store.settings.theme ?? 'system';
  const effectiveScheme = storedTheme === 'system' ? systemScheme : storedTheme;
  const isDark = effectiveScheme === 'dark';

  useEffect(() => {
    const bg = isDark ? "#111218" : "#F4F4F8";
    SystemUI.setBackgroundColorAsync(bg).catch((err) => {
      console.warn("SystemUI.setBackgroundColorAsync failed:", err);
    });
  }, [isDark]);

  return (
    <StatusBar
      style={isDark ? 'light' : 'dark'}
    />
  );
}

function RootLayoutNav() {
  return (
    <View style={{ flex: 1 }}>
      <ThemeBackground />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="profile" />
        <Stack.Screen name="plan/[id]" options={{ headerShown: false, animation: "slide_from_right" }} />
        <Stack.Screen name="plan/create" options={{ headerShown: false, animation: "slide_from_bottom", presentation: "modal" }} />
        <Stack.Screen name="day/[id]" options={{ headerShown: false, animation: "slide_from_right" }} />
        <Stack.Screen name="session/[dayId]" options={{ headerShown: false, animation: Platform.OS === 'web' ? 'none' : 'slide_from_bottom', presentation: Platform.OS === 'web' ? 'card' : 'fullScreenModal' }} />
        <Stack.Screen name="library/index" options={{ headerShown: false, animation: "slide_from_right" }} />
        <Stack.Screen name="library/add" options={{ headerShown: false, animation: "slide_from_right" }} />
      </Stack>
      <GlobalTabBar />
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <AppDataProvider>
            <GestureHandlerRootView>
              <KeyboardProvider>
                <RootLayoutNav />
              </KeyboardProvider>
            </GestureHandlerRootView>
          </AppDataProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
