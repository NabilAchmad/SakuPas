import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { UpdateChecker } from '../components/UpdateChecker';
import { FinanceProvider } from '../store/FinanceContext';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <FinanceProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
        </Stack>
        <UpdateChecker />
      </FinanceProvider>
    </SafeAreaProvider>
  );
}
