import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { formatIDR } from './financeEngine';

const CHANNEL_ID = 'saving-reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function ensureNotificationChannel(): Promise<void> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Pengingat Nabung Harian',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
    });
  }
}

export async function requestAppNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  await ensureNotificationChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.status === 'granted') return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.status === 'granted';
}

export async function syncSavingReminderNotification(
  activeGoalName: string | null,
  dailyRequired: number,
  hasSavedToday: boolean,
  enabled: boolean
): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!enabled || !activeGoalName || dailyRequired <= 0 || hasSavedToday) {
      return;
    }

    const perm = await Notifications.getPermissionsAsync();
    if (perm.status !== 'granted') return;

    await ensureNotificationChannel();

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Belum Ada Progres Nabung Hari Ini',
        body: `Minimal sisihkan ${formatIDR(dailyRequired)} dari total saldo untuk target "${activeGoalName}".`,
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 20,
        minute: 0,
        channelId: CHANNEL_ID,
      },
    });
  } catch {
    // Ignore in environments without notification support
  }
}

export async function sendInstantSavingReminder(
  goalName: string | null,
  dailyRequired: number
): Promise<boolean> {
  const granted = await requestAppNotificationPermission();
  if (!granted) return false;

  const body =
    goalName && dailyRequired > 0
      ? `Belum ada progres nabung hari ini. Minimal sisihkan ${formatIDR(dailyRequired)} untuk "${goalName}".`
      : 'Pengingat harian SakuPas aktif! Cek target tabunganmu hari ini.';

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Pengingat Nabung SakuPas',
      body,
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 2,
      channelId: CHANNEL_ID,
    },
  });
  return true;
}
