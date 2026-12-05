import Constants from 'expo-constants';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { UpdateChecker } from '../components/UpdateChecker';
import { FinanceProvider, useFinance } from '../store/FinanceContext';
import { THEME } from '../theme/colors';

function BrandedSplashGate({ children }: { children: React.ReactNode }) {
  const { isHydrated } = useFinance();
  const insets = useSafeAreaInsets();
  const [minDelayDone, setMinDelayDone] = useState(false);
  const [removed, setRemoved] = useState(false);

  const fade = useRef(new Animated.Value(1)).current;
  const logoScale = useRef(new Animated.Value(0.88)).current;
  const coinSpin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(logoScale, {
      toValue: 1,
      speed: 14,
      bounciness: 6,
      useNativeDriver: true,
    }).start();

    const spinLoop = Animated.loop(
      Animated.timing(coinSpin, {
        toValue: 1,
        duration: 1100,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      })
    );
    spinLoop.start();

    const timer = setTimeout(() => setMinDelayDone(true), 1400);
    return () => {
      clearTimeout(timer);
      spinLoop.stop();
    };
  }, [logoScale, coinSpin]);

  useEffect(() => {
    if (isHydrated && minDelayDone && !removed) {
      Animated.timing(fade, {
        toValue: 0,
        duration: 280,
        useNativeDriver: true,
      }).start(() => setRemoved(true));
    }
  }, [isHydrated, minDelayDone, removed, fade]);

  const rotateY = coinSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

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

            {/* Spinning Money Coin Loader */}
            <View style={styles.loaderWrap}>
              <Animated.View
                style={[
                  styles.coinOuter,
                  {
                    transform: [{ perspective: 600 }, { rotateY }],
                  },
                ]}
              >
                <View style={styles.coinInner}>
                  <Text style={styles.coinText}>Rp</Text>
                </View>
              </Animated.View>
              <Text style={styles.loadingLabel}>Menyiapkan data keuangan...</Text>
            </View>
          </Animated.View>
          <Text style={[styles.splashVersion, { bottom: Math.max(insets.bottom, 16) + 18 }]}>
            v{Constants.expoConfig?.version ?? Constants.nativeAppVersion ?? '1.0.22'}
          </Text>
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
            <Stack.Screen name="history" />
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
  loaderWrap: {
    marginTop: 28,
    alignItems: 'center',
    gap: 10,
  },
  coinOuter: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F59E0B',
    borderWidth: 3,
    borderColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#D97706',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
  },
  coinInner: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 13,
  },
  loadingLabel: {
    fontSize: 11,
    color: THEME.textMuted,
    fontWeight: '600',
  },
  splashVersion: {
    position: 'absolute',
    bottom: 36,
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
    letterSpacing: 0.4,
  },
});
