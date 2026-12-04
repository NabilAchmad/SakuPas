import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AnimatedProgressBar,
  FadeSlideIn,
  LivePulseDot,
  ScalePressable,
} from '../../components/AnimatedViews';
import { AppHeader } from '../../components/AppHeader';
import { LocationExpenseCard } from '../../components/LocationExpenseCard';
import { NotificationAccessCard } from '../../components/NotificationAccessCard';
import { useFinance } from '../../store/FinanceContext';
import { THEME } from '../../theme/colors';
import {
  computeDailyGoalPlan,
  formatCompactIDR,
  formatIDR,
  formatNumberInput,
  parseNumberInput,
} from '../../utils/financeEngine';

export default function DashboardScreen() {
  const {
    totalBalance,
    setTotalBalance,
    transactions,
    categories,
    analytics,
    goals,
    hasSavedToday,
  } = useFinance();
  const [hideBalances, setHideBalances] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [balanceInput, setBalanceInput] = useState('');

  const mask = (formatted: string) => (hideBalances ? 'Rp ••••••' : formatted);

  const currentMonthLabel = new Date().toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });

  const dailyLimit = Math.max(1, analytics.safeToSpendToday + analytics.spentToday);
  const dailyRemainPct =
    analytics.safeToSpendToday <= 0
      ? 0
      : Math.max(0, Math.min(100, Math.round((analytics.safeToSpendToday / dailyLimit) * 100)));
  const safeStatus: 'aman' | 'waspada' | 'habis' =
    analytics.safeToSpendToday <= 0 || totalBalance <= 0
      ? 'habis'
      : analytics.spentToday > analytics.safeToSpendToday
      ? 'waspada'
      : 'aman';

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const recentTx = transactions.slice(0, 5);
  const activeGoal = goals.find((g) => g.currentAmount < g.targetAmount);
  const activeGoalPlan = activeGoal
    ? computeDailyGoalPlan(
        activeGoal.targetAmount,
        activeGoal.currentAmount,
        activeGoal.targetDays ?? 30,
        activeGoal.lastSavedDateISO,
        totalBalance,
        analytics.monthlyIncome,
        activeGoal.deadlineISO
      )
    : null;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <AppHeader title="SakuPas" subtitle={currentMonthLabel} />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Hero Card: Total Saldo Tunggal */}
        <FadeSlideIn delay={0}>
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <Text style={styles.heroLabel}>Total Saldo</Text>
              <Pressable
                style={styles.heroEyeBtn}
                onPress={() => setHideBalances((v) => !v)}
                hitSlop={10}
              >
                <Feather
                  name={hideBalances ? 'eye-off' : 'eye'}
                  size={17}
                  color="#FFFFFF"
                />
              </Pressable>
            </View>
            <Text style={styles.heroBalance}>{mask(formatIDR(totalBalance))}</Text>

            <View style={styles.heroActions}>
              <ScalePressable
                style={styles.heroActionBtn}
                onPress={() => {
                  setBalanceInput(totalBalance > 0 ? formatNumberInput(String(totalBalance)) : '');
                  setEditModalVisible(true);
                }}
              >
                <Feather name="edit-2" size={15} color="#FFFFFF" />
                <Text style={styles.heroActionText}>Atur Saldo</Text>
              </ScalePressable>
              <ScalePressable
                style={[styles.heroActionBtn, styles.heroActionSecondary]}
                onPress={() => router.push({ pathname: '/(tabs)/input', params: { openOcr: '1' } })}
              >
                <Feather name="camera" size={15} color={THEME.onPrimaryContainer} />
                <Text style={[styles.heroActionText, { color: THEME.onPrimaryContainer }]}>
                  Scan Struk
                </Text>
              </ScalePressable>
            </View>
          </View>
        </FadeSlideIn>

        {/* Konfirmasi Akses Notifikasi Semua E-Wallet */}
        <FadeSlideIn delay={60}>
          <NotificationAccessCard />
        </FadeSlideIn>

        {/* Laporan Harian Nabung (jika ada target aktif & belum setor hari ini) */}
        {activeGoal && activeGoalPlan && !hasSavedToday && (
          <FadeSlideIn delay={90}>
            <ScalePressable
              style={styles.savingAlertBanner}
              onPress={() => router.push('/(tabs)/targets')}
            >
              <View style={styles.savingAlertLeft}>
                <LivePulseDot color={THEME.warning} size={8} />
                <Text style={styles.savingAlertText} numberOfLines={1}>
                  Belum nabung hari ini · Min {formatCompactIDR(activeGoalPlan.dailyRequired)} ({activeGoal.name})
                </Text>
              </View>
              <Feather name="chevron-right" size={15} color={THEME.warningText} />
            </ScalePressable>
          </FadeSlideIn>
        )}

        {/* Safe-to-Spend Hari Ini */}
        <FadeSlideIn delay={120}>
          <View style={styles.card}>
            <View style={styles.cardTopRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>Safe-to-Spend Hari Ini</Text>
                <Text style={styles.cardSub}>
                  {formatCompactIDR(Math.min(analytics.remainingBudget, totalBalance))} ÷ {analytics.remainingDaysInMonth} hari
                </Text>
              </View>
              <View
                style={[
                  styles.statusBadge,
                  {
                    backgroundColor:
                      safeStatus === 'aman'
                        ? THEME.successBg
                        : safeStatus === 'waspada'
                        ? THEME.warningBg
                        : THEME.errorBg,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.statusBadgeText,
                    {
                      color:
                        safeStatus === 'aman'
                          ? THEME.successText
                          : safeStatus === 'waspada'
                          ? THEME.warningText
                          : THEME.errorText,
                    },
                  ]}
                >
                  {safeStatus === 'aman' ? 'Aman' : safeStatus === 'waspada' ? 'Waspada' : 'Habis'}
                </Text>
              </View>
            </View>

            <Text style={styles.safeAmount}>{mask(formatIDR(analytics.safeToSpendToday))}</Text>

            <AnimatedProgressBar
              percentage={dailyRemainPct}
              color={
                safeStatus === 'aman'
                  ? THEME.success
                  : safeStatus === 'waspada'
                  ? THEME.warning
                  : THEME.error
              }
              trackColor={THEME.surfaceMuted}
            />

            <View style={styles.safeFooter}>
              <Text style={styles.safeFootText}>
                Terpakai hari ini: {mask(formatCompactIDR(analytics.spentToday))}
              </Text>
              <Text style={styles.safeFootPct}>{dailyRemainPct}% tersisa</Text>
            </View>
          </View>
        </FadeSlideIn>

        {/* Perkiraan Pengeluaran Live Location */}
        <FadeSlideIn delay={150}>
          <LocationExpenseCard safeToSpendToday={analytics.safeToSpendToday} />
        </FadeSlideIn>

        {/* Pemasukan vs Pengeluaran */}
        <FadeSlideIn delay={180}>
          <View style={styles.card}>
            <View style={styles.cardTopRow}>
              <Text style={styles.cardTitle}>Arus Kas Bulan Ini</Text>
            </View>

            <View style={styles.flowRow}>
              <View style={[styles.flowBox, { backgroundColor: '#ECFDF5' }]}>
                <View style={styles.flowHeader}>
                  <Feather name="trending-up" size={14} color={THEME.success} />
                  <Text style={styles.flowLabel}>Pemasukan</Text>
                </View>
                <Text style={[styles.flowVal, { color: THEME.successText }]}>
                  {mask(formatIDR(analytics.monthlyIncome))}
                </Text>
              </View>

              <View style={[styles.flowBox, { backgroundColor: '#FEF2F2' }]}>
                <View style={styles.flowHeader}>
                  <Feather name="trending-down" size={14} color={THEME.error} />
                  <Text style={styles.flowLabel}>Pengeluaran</Text>
                </View>
                <Text style={[styles.flowVal, { color: THEME.errorText }]}>
                  {mask(formatIDR(analytics.monthlyExpense))}
                </Text>
              </View>
            </View>
          </View>
        </FadeSlideIn>

        {/* Top-3 Kategori Boros */}
        <FadeSlideIn delay={240}>
          <View style={styles.card}>
            <View style={styles.cardTopRow}>
              <Text style={styles.cardTitle}>Pengeluaran Terbesar</Text>
              <Pressable onPress={() => router.push('/(tabs)/budget')}>
                <Text style={styles.linkText}>Budget</Text>
              </Pressable>
            </View>

            {analytics.topCategories.length === 0 ? (
              <Text style={styles.emptyText}>Belum ada pengeluaran bulan ini.</Text>
            ) : (
              analytics.topCategories.map((item) => (
                <View key={item.categoryId} style={styles.topCatItem}>
                  <View style={styles.topCatRow}>
                    <Text style={styles.topCatName}>{item.label}</Text>
                    <Text style={styles.topCatAmount}>
                      {mask(formatIDR(item.amount))} · {item.pct}%
                    </Text>
                  </View>
                  <AnimatedProgressBar
                    percentage={item.pct}
                    color={item.color}
                    trackColor={THEME.surfaceMuted}
                  />
                </View>
              ))
            )}
          </View>
        </FadeSlideIn>

        {/* Aktivitas Terbaru */}
        <FadeSlideIn delay={300}>
          <View style={styles.card}>
            <View style={styles.cardTopRow}>
              <Text style={styles.cardTitle}>Aktivitas Terbaru</Text>
              <Pressable onPress={() => router.push('/history')}>
                <Text style={styles.linkText}>Semua</Text>
              </Pressable>
            </View>
            {recentTx.length === 0 ? (
              <Text style={styles.emptyText}>Belum ada transaksi.</Text>
            ) : (
              recentTx.map((tx, idx) => {
                const cat = categoryMap.get(tx.categoryId);
                const isIncome = tx.type === 'income';
                return (
                  <View
                    key={tx.id}
                    style={[styles.txRow, idx < recentTx.length - 1 && styles.txDivider]}
                  >
                    <View
                      style={[
                        styles.txIcon,
                        { backgroundColor: isIncome ? THEME.successBg : '#FEF2F2' },
                      ]}
                    >
                      <Feather
                        name={(cat?.icon ?? 'circle') as keyof typeof Feather.glyphMap}
                        size={15}
                        color={isIncome ? THEME.success : THEME.error}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.txNote} numberOfLines={1}>
                        {tx.note}
                      </Text>
                      <Text style={styles.txMeta}>
                        {tx.ewalletLabel ? `${tx.ewalletLabel} · ` : ''}
                        {cat?.label ?? ''}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.txAmount,
                        { color: isIncome ? THEME.success : THEME.text },
                      ]}
                    >
                      {isIncome ? '+' : '-'}
                      {mask(formatIDR(tx.amount))}
                    </Text>
                  </View>
                );
              })
            )}
          </View>
        </FadeSlideIn>
      </ScrollView>

      {/* Modal Atur Total Saldo */}
      <Modal visible={editModalVisible} transparent animationType="fade">
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalBox}>
            <Text style={styles.cardTitle}>Atur Total Saldo</Text>
            <Text style={styles.cardSub}>Masukkan total saldo gabungan kamu saat ini:</Text>
            <View style={styles.amountBox}>
              <Text style={styles.rpPrefix}>Rp</Text>
              <TextInput
                style={styles.amountInput}
                keyboardType="numeric"
                value={balanceInput}
                onChangeText={(t) => setBalanceInput(formatNumberInput(t))}
                placeholder="0"
                autoFocus
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable
                style={[styles.modalBtn, { backgroundColor: THEME.surfaceMuted }]}
                onPress={() => setEditModalVisible(false)}
              >
                <Text style={[styles.modalBtnText, { color: THEME.textMuted }]}>Batal</Text>
              </Pressable>
              <Pressable
                style={[styles.modalBtn, { backgroundColor: THEME.primary }]}
                onPress={() => {
                  setTotalBalance(parseNumberInput(balanceInput));
                  setEditModalVisible(false);
                }}
              >
                <Text style={styles.modalBtnText}>Simpan</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  container: {
    padding: 16,
    paddingBottom: 28,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: THEME.background,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCard: {
    backgroundColor: THEME.primary,
    borderRadius: 22,
    padding: 18,
    marginBottom: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroLabel: {
    color: '#D5F5EF',
    fontSize: 12,
    fontWeight: '600',
  },
  heroEyeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBalance: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '800',
    marginTop: 6,
    marginBottom: 16,
  },
  heroActions: {
    flexDirection: 'row',
    gap: 10,
  },
  heroActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: THEME.primaryContainer,
    paddingVertical: 11,
    borderRadius: 12,
  },
  heroActionSecondary: {
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  heroActionText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  card: {
    backgroundColor: THEME.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    marginBottom: 14,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: THEME.text,
  },
  cardSub: {
    fontSize: 11,
    color: THEME.textMuted,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  safeAmount: {
    fontSize: 24,
    fontWeight: '800',
    color: THEME.primary,
    marginBottom: 10,
  },
  progressBg: {
    height: 8,
    backgroundColor: THEME.surfaceMuted,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  safeFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  safeFootText: {
    fontSize: 11,
    color: THEME.textMuted,
  },
  safeFootPct: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.primary,
  },
  flowRow: {
    flexDirection: 'row',
    gap: 10,
  },
  flowBox: {
    flex: 1,
    padding: 12,
    borderRadius: 12,
  },
  flowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  flowLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.textMuted,
  },
  flowVal: {
    fontSize: 14,
    fontWeight: '800',
  },
  linkText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.primary,
  },
  emptyText: {
    color: THEME.textMuted,
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 10,
  },
  topCatItem: {
    marginBottom: 12,
  },
  topCatRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  topCatName: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.text,
  },
  topCatAmount: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.text,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  txDivider: {
    borderBottomWidth: 1,
    borderBottomColor: THEME.surfaceMuted,
  },
  txIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txNote: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.text,
  },
  txMeta: {
    fontSize: 11,
    color: THEME.textMuted,
    marginTop: 2,
  },
  txAmount: {
    fontSize: 13,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalBox: {
    backgroundColor: THEME.surface,
    borderRadius: 20,
    padding: 20,
  },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.background,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    marginTop: 12,
    marginBottom: 14,
  },
  rpPrefix: {
    fontSize: 15,
    fontWeight: '700',
    color: THEME.textMuted,
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 16,
    fontWeight: '700',
    color: THEME.text,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  savingAlertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.warningBg,
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 14,
  },
  savingAlertLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  savingAlertText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.warningText,
    flex: 1,
  },
});
