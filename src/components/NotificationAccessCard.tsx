import { Feather } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import React, { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFinance } from '../store/FinanceContext';
import { THEME } from '../theme/colors';
import { LivePulseDot, ScalePressable } from './AnimatedViews';

export function NotificationAccessCard() {
  const { notifAccessConfirmed, setNotifAccessConfirmed } = useFinance();
  const [confirmModalVisible, setConfirmModalVisible] = useState(false);

  const handleOpenSettingsAndConfirm = async () => {
    setNotifAccessConfirmed(true);
    setConfirmModalVisible(false);

    if (Platform.OS === 'android') {
      try {
        await Linking.sendIntent('android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS');
        return;
      } catch {
        // Fallback to general app settings
      }
    }
    Linking.openSettings().catch(() => {});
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
              ? 'Notifikasi E-Wallet Aktif'
              : 'Aktifkan Akses Notifikasi E-Wallet'}
          </Text>
        </View>
        <View style={styles.right}>
          <Text
            style={[
              styles.actionLabel,
              { color: notifAccessConfirmed ? THEME.successText : THEME.warningText },
            ]}
          >
            {notifAccessConfirmed ? 'Kelola' : 'Verifikasi'}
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
            <Text style={styles.modalTitle}>Konfirmasi Akses Notifikasi</Text>
            <Text style={styles.modalDesc}>
              Izinkan SakuPas membaca notifikasi transaksi dari{' '}
              <Text style={styles.bold}>semua aplikasi E-Wallet</Text> (ShopeePay, DANA, GoPay, OVO, QRIS).
            </Text>

            <View style={styles.privacyBox}>
              <Feather name="lock" size={14} color={THEME.primary} />
              <Text style={styles.privacyText}>
                Diproses 100% lokal di HP dan disimpan ke penyimpanan internal aplikasi.
              </Text>
            </View>

            <ScalePressable style={styles.confirmBtn} onPress={handleOpenSettingsAndConfirm}>
              <Text style={styles.confirmBtnText}>Setuju & Buka Pengaturan</Text>
            </ScalePressable>

            {notifAccessConfirmed && (
              <Pressable
                style={styles.revokeBtn}
                onPress={() => {
                  setNotifAccessConfirmed(false);
                  setConfirmModalVisible(false);
                }}
              >
                <Text style={styles.revokeText}>Nonaktifkan Status</Text>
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
  privacyBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#E6F4F1',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    width: '100%',
  },
  privacyText: {
    flex: 1,
    fontSize: 11,
    color: THEME.primary,
    lineHeight: 16,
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
  revokeBtn: {
    width: '100%',
    paddingVertical: 10,
    alignItems: 'center',
  },
  revokeText: {
    color: THEME.error,
    fontWeight: '600',
    fontSize: 13,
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
