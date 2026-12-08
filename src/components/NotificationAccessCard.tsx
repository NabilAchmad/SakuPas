import { Feather } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFinance } from '../store/FinanceContext';
import { THEME } from '../theme/colors';
import { computeDailyGoalPlan } from '../utils/financeEngine';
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
    budgetRule,
  } = useFinance();
  const savingIntervalDays = Math.max(1, budgetRule.savingIntervalDays ?? 1);
  const [confirmModalVisible, setConfirmModalVisible] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>({
    visible: false,
    type: 'info',
    title: '',
    message: '',
  });

  const activeGoal = goals.find((g) => g.currentAmount < g.targetAmount);
  const activePlan = activeGoal
    ? computeDailyGoalPlan(
        activeGoal.targetAmount,
        activeGoal.currentAmount,
        activeGoal.targetDays ?? 30,
        activeGoal.lastSavedDateISO,
        totalBalance,
        analytics.monthlyIncome,
        activeGoal.deadlineISO,
        savingIntervalDays
      )
    : null;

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
      activePlan?.cycleRequired ?? 0,
      savingIntervalDays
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
          notifAccessConfirmed ? styles.bannerActive : styles.bannerInactive,
        ]}
        onPress={() => setConfirmModalVisible(true)}
      >
        <View style={styles.left}>
          {notifAccessConfirmed ? (
            <LivePulseDot color={THEME.success} size={8} />
          ) : (
            <Feather name="bell" size={16} color={THEME.warningText} />
          )}
          <Text
            style={[
              styles.bannerText,
              { color: notifAccessConfirmed ? THEME.successText : THEME.warningText },
            ]}
            numberOfLines={1}
          >
            {notifAccessConfirmed
              ? 'Notifikasi Pengingat Nabung Aktif'
              : 'Aktifkan Notifikasi Pengingat HP'}
          </Text>
        </View>
        <View style={styles.right}>
          <Text
            style={[
              styles.actionLabel,
              { color: notifAccessConfirmed ? THEME.successText : THEME.warningText },
            ]}
          >
            {notifAccessConfirmed ? 'Kelola' : 'Aktifkan'}
          </Text>
          <Feather
            name="chevron-right"
            size={15}
            color={notifAccessConfirmed ? THEME.successText : THEME.warningText}
          />
        </View>
      </ScalePressable>

      <Modal visible={confirmModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalIconWrap}>
              <Feather name="bell" size={24} color={THEME.primary} />
            </View>
            <Text style={styles.modalTitle}>Pengingat Nabung HP</Text>
            <Text style={styles.modalDesc}>
              SakuPas akan mengirim notifikasi ke HP-mu setiap malam (20:00) jika belum ada progres
              tabungan hari itu.
            </Text>

            <ScalePressable style={styles.confirmBtn} onPress={handleEnableNotifications}>
              <Text style={styles.confirmBtnText}>Izinkan & Aktifkan Pengingat</Text>
            </ScalePressable>

            <ScalePressable style={styles.testBtn} onPress={handleTestNotification}>
              <Text style={styles.testBtnText}>Kirim Test Notifikasi (2 Detik)</Text>
            </ScalePressable>

            <Pressable
              style={styles.settingsBtn}
              onPress={() => {
                setConfirmModalVisible(false);
                Linking.openSettings().catch(() => {});
              }}
            >
              <Text style={styles.settingsBtnText}>Buka Pengaturan Aplikasi</Text>
            </Pressable>

            {notifAccessConfirmed && (
              <Pressable
                style={styles.revokeBtn}
                onPress={() => {
                  setNotifAccessConfirmed(false);
                  setConfirmModalVisible(false);
                }}
              >
                <Text style={styles.revokeText}>Nonaktifkan Pengingat</Text>
              </Pressable>
            )}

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
    marginBottom: 16,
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
  revokeBtn: {
    width: '100%',
    paddingVertical: 8,
    alignItems: 'center',
  },
  revokeText: {
    color: THEME.error,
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
