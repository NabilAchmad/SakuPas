import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { UpdateChecker } from '../components/UpdateChecker';
import { FinanceProvider, useFinance } from '../store/FinanceContext';
import { THEME } from '../theme/colors';

function BrandedSplashGate({ children }: { children: React.ReactNode }) {
  const { isHydrated } = useFinance();
  const [minDelayDone, setMinDelayDone] = useState(false);
  const [removed, setRemoved] = useState(false);

  const fade = useRef(new Animated.Value(1)).current;
  const logoScale = useRef(new Animated.Value(0.88)).current;

  useEffect(() => {
    Animated.spring(logoScale, {
      toValue: 1,
      speed: 14,
      bounciness: 6,
      useNativeDriver: true,
    }).start();

    const timer = setTimeout(() => setMinDelayDone(true), 850);
    return () => clearTimeout(timer);
  }, [logoScale]);

  useEffect(() => {
    if (isHydrated && minDelayDone && !removed) {
      Animated.timing(fade, {
        toValue: 0,
        duration: 280,
        useNativeDriver: true,
      }).start(() => setRemoved(true));
    }
  }, [isHydrated, minDelayDone, removed, fade]);

  return (
    <View style={{ flex: 1 }}>
      {children}
      {!removed && (
        <Animated.View style={[styles.splashOverlay, { opacity: fade }]} pointerEvents="none">
          <Animated.View style={[styles.splashCenter, { transform: [{ scale: logoScale }] }]}>
            <Image
              source={require('../../assets/icon.png')}
              style={styles.splashLogo}
              resizeMode="contain"
            />
            <Text style={styles.splashTitle}>SakuPas</Text>
            <Text style={styles.splashTagline}>Atur Saldo & Budget Harian</Text>
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <FinanceProvider>
        <StatusBar style="dark" />
        <BrandedSplashGate>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(tabs)" />
          </Stack>
          <UpdateChecker />
        </BrandedSplashGate>
      </FinanceProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splashOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: THEME.background,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
  },
  splashCenter: {
    alignItems: 'center',
  },
  splashLogo: {
    width: 92,
    height: 92,
    borderRadius: 22,
    marginBottom: 14,
  },
  splashTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: THEME.primary,
    letterSpacing: -0.6,
  },
  splashTagline: {
    fontSize: 13,
    color: THEME.textMuted,
    marginTop: 4,
    fontWeight: '500',
  },
});
