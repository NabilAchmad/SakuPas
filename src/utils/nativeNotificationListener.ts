import { DeviceEventEmitter, NativeModules, Platform } from 'react-native';

export interface CapturedWalletNotification {
  packageName: string;
  text: string;
  timestamp: number;
}

interface NativeNotifModuleShape {
  isNotificationListenerEnabled: () => Promise<boolean>;
  openNotificationListenerSettings: () => void;
  consumePendingNotifications: () => Promise<string>;
}

const NativeMod: NativeNotifModuleShape | undefined = NativeModules.SakuPasNotifModule;

export function hasNativeNotificationListener(): boolean {
  return Platform.OS === 'android' && Boolean(NativeMod);
}

export async function checkNotificationListenerEnabled(): Promise<boolean> {
  if (!hasNativeNotificationListener() || !NativeMod) return false;
  try {
    return await NativeMod.isNotificationListenerEnabled();
  } catch {
    return false;
  }
}

export function openAndroidNotificationListenerSettings(): boolean {
  if (!hasNativeNotificationListener() || !NativeMod) return false;
  try {
    NativeMod.openNotificationListenerSettings();
    return true;
  } catch {
    return false;
  }
}

export async function consumePendingWalletNotifications(): Promise<CapturedWalletNotification[]> {
  if (!hasNativeNotificationListener() || !NativeMod) return [];
  try {
    const raw = await NativeMod.consumePendingNotifications();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function subscribeWalletNotifications(
  onNotification: (item: CapturedWalletNotification) => void
): () => void {
  if (!hasNativeNotificationListener()) return () => {};
  const sub = DeviceEventEmitter.addListener('onWalletNotification', onNotification);
  return () => sub.remove();
}
