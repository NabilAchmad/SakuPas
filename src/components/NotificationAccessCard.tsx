import { Feather } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFinance } from '../store/FinanceContext';
import { THEME } from '../theme/colors';
import { computeDailyGoalPlan } from '../utils/financeEngine';
import {
  checkNotificationListenerEnabled,
  hasNativeNotificationListener,
  openAndroidNotificationListenerSettings,
} from '../utils/nativeNotificationListener';
import {
  requestAppNotificationPermission,
  sendInstantSavingReminder,
} from '../utils/savingNotifications';
import { LivePulseDot, ScalePressable } from './AnimatedViews';
import { FeedbackModal, FeedbackState } from './FeedbackModal';

export function NotificationAccessCard() {
  const {
    notifAccessConfirmed,
    setNotifAccessConfirmed,
    goals,
    totalBalance,
    analytics,
  } = useFinance();
  const [confirmModalVisible, setConfirmModalVisible] = useState(false);
  const [listenerActive, setListenerActive] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>({
    visible: false,
    type: 'info',
    title: '',
    message: '',
  });

  const refreshListenerStatus = useCallback(async () => {
    const enabled = await checkNotificationListenerEnabled();
    setListenerActive(enabled);
  }, []);

  useEffect(() => {
    refreshListenerStatus();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refreshListenerStatus();
      }
    });
    return () => sub.remove();
  }, [refreshListenerStatus]);

  const activeGoal = goals.find((g) => g.currentAmount < g.targetAmount);
  const activePlan = activeGoal
    ? computeDailyGoalPlan(
        activeGoal.targetAmount,
        activeGoal.currentAmount,
        activeGoal.targetDays ?? 30,
        activeGoal.lastSavedDateISO,
        totalBalance,
        analytics.monthlyIncome
      )
    : null;

  const isFullyActive = listenerActive || notifAccessConfirmed;

  const handleOpenWalletListenerSettings = () => {
    setConfirmModalVisible(false);
    const opened = openAndroidNotificationListenerSettings();
    if (!opened) {
      setFeedback({
        visible: true,
        type: 'info',
        title: 'Khusus Build APK Android',
        message: 'Akses Listener Notifikasi otomatis aktif di build APK Android (bukan Expo Go).',
      });
    }
  };

  const handleEnableNotifications = async () => {
    const granted = await requestAppNotificationPermission();
    setConfirmModalVisible(false);

    if (granted) {
      setNotifAccessConfirmed(true);
      setFeedback({
        visible: true,
        type: 'success',
        title: 'Pengingat HP Aktif',
        message: 'SakuPas akan mengirim pengingat ke HP setiap jam 20:00 jika belum ada progres nabung hari itu.',
      });
    } else {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Izin Notifikasi Ditolak',
        message: 'Buka Pengaturan Aplikasi untuk mengizinkan notifikasi SakuPas.',
      });
    }
  };

  const handleTestNotification = async () => {
    const ok = await sendInstantSavingReminder(
      activeGoal?.name ?? null,
      activePlan?.dailyRequired ?? 0
    );
    setConfirmModalVisible(false);
    if (ok) {
      setNotifAccessConfirmed(true);
      setFeedback({
        visible: true,
        type: 'info',
        title: 'Notifikasi Dikirim',
        message: 'Notifikasi pengingat akan muncul di HP dalam 2 detik.',
      });
    } else {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Izin Diperlukan',
        message: 'Aktifkan izin notifikasi terlebih dahulu.',
      });
    }
  };

  return (
    <>
      <ScalePressable
        style={[
          styles.banner,
          isFullyActive ? styles.bannerActive : styles.bannerInactive,
        ]}
        onPress={() => setConfirmModalVisible(true)}
      >
        <View style={styles.left}>
          {isFullyActive ? (
            <LivePulseDot color={THEME.success} size={8} />
          ) : (
            <Feather name="bell" size={16} color={THEME.warningText} />
          )}
          <Text
            style={[
              styles.bannerText,
              { color: isFullyActive ? THEME.successText : THEME.warningText },
            ]}
            numberOfLines={1}
          >
            {listenerActive
              ? 'Auto-Catat Notifikasi E-Wallet Aktif'
              : notifAccessConfirmed
              ? 'Pengingat HP Aktif · Atur Auto-Catat'
              : 'Aktifkan Notifikasi & Auto-Catat'}
          </Text>
        </View>
        <View style={styles.right}>
          <Text
            style={[
              styles.actionLabel,
              { color: isFullyActive ? THEME.successText : THEME.warningText },
            ]}
          >
            {isFullyActive ? 'Kelola' : 'Aktifkan'}
          </Text>
          <Feather
            name="chevron-right"
            size={15}
            color={isFullyActive ? THEME.successText : THEME.warningText}
          />
        </View>
      </ScalePressable>

      <Modal visible={confirmModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalIconWrap}>
              <Feather name="bell" size={24} color={THEME.primary} />
            </View>
            <Text style={styles.modalTitle}>Pengaturan Notifikasi</Text>
            <Text style={styles.modalDesc}>
              Aktifkan <Text style={styles.bold}>Auto-Catat E-Wallet</Text> untuk membaca notifikasi
              ShopeePay, DANA, GoPay, OVO, & Bank secara otomatis di HP.
            </Text>

            {hasNativeNotificationListener() && (
              <View
                style={[
                  styles.statusRow,
                  { backgroundColor: listenerActive ? THEME.successBg : THEME.warningBg },
                ]}
              >
                <Text
                  style={[
                    styles.statusText,
                    { color: listenerActive ? THEME.successText : THEME.warningText },
                  ]}
                >
                  Auto-Catat E-Wallet: {listenerActive ? 'Aktif' : 'Belum Diizinkan'}
                </Text>
              </View>
            )}

            <ScalePressable
              style={styles.confirmBtn}
              onPress={handleOpenWalletListenerSettings}
            >
              <Text style={styles.confirmBtnText}>
                {listenerActive ? 'Cek Akses Notifikasi E-Wallet' : 'Izinkan Auto-Catat E-Wallet'}
              </Text>
            </ScalePressable>

            <ScalePressable style={styles.testBtn} onPress={handleEnableNotifications}>
              <Text style={styles.testBtnText}>Aktifkan Pengingat Nabung (20:00)</Text>
            </ScalePressable>

            <Pressable style={styles.settingsBtn} onPress={handleTestNotification}>
              <Text style={styles.settingsBtnText}>Kirim Test Notifikasi (2 Detik)</Text>
            </Pressable>

            <Pressable
              style={styles.settingsBtn}
              onPress={() => {
                setConfirmModalVisible(false);
                Linking.openSettings().catch(() => {});
              }}
            >
              <Text style={styles.settingsBtnText}>Buka Pengaturan Aplikasi</Text>
            </Pressable>

            <Pressable
              style={styles.cancelBtn}
              onPress={() => setConfirmModalVisible(false)}
            >
              <Text style={styles.cancelBtnText}>Tutup</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <FeedbackModal
        state={feedback}
        onClose={() => setFeedback((prev) => ({ ...prev, visible: false }))}
      />
    </>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
    marginBottom: 14,
    borderWidth: 1,
  },
  bannerActive: {
    backgroundColor: THEME.successBg,
    borderColor: '#A7F3D0',
  },
  bannerInactive: {
    backgroundColor: THEME.warningBg,
    borderColor: '#FDE68A',
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  bannerText: {
    fontSize: 12,
    fontWeight: '700',
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalBox: {
    backgroundColor: THEME.surface,
    borderRadius: 22,
    padding: 20,
    alignItems: 'center',
  },
  modalIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#E6F4F1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: THEME.text,
    marginBottom: 8,
    textAlign: 'center',
  },
  modalDesc: {
    fontSize: 13,
    color: THEME.textMuted,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 12,
  },
  bold: {
    fontWeight: '700',
    color: THEME.text,
  },
  statusRow: {
    width: '100%',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 12,
    alignItems: 'center',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  confirmBtn: {
    width: '100%',
    backgroundColor: THEME.primary,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  confirmBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  testBtn: {
    width: '100%',
    backgroundColor: '#E6F4F1',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 6,
  },
  testBtnText: {
    color: THEME.primary,
    fontWeight: '700',
    fontSize: 13,
  },
  settingsBtn: {
    width: '100%',
    paddingVertical: 8,
    alignItems: 'center',
  },
  settingsBtnText: {
    color: THEME.secondary,
    fontWeight: '600',
    fontSize: 12,
  },
  cancelBtn: {
    width: '100%',
    paddingVertical: 8,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: THEME.textMuted,
    fontWeight: '600',
    fontSize: 13,
  },
});
