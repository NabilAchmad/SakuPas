import { Feather } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  LayoutAnimation,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  UIManager,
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
import { FeedbackModal, FeedbackState } from '../../components/FeedbackModal';
import { useFinance } from '../../store/FinanceContext';
import { THEME } from '../../theme/colors';
import {
  computeDailyGoalPlan,
  formatCompactIDR,
  formatIDR,
  formatNumberInput,
  parseNumberInput,
} from '../../utils/financeEngine';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function TargetsScreen() {
  const {
    goals,
    addGoal,
    updateGoal,
    deleteGoal,
    contributeGoal,
    withdrawGoal,
    analytics,
    budgetRule,
    totalBalance,
    hasSavedToday,
  } = useFinance();

  const savingIntervalDays = Math.max(1, budgetRule.savingIntervalDays ?? 1);
  const cycleUnitLabel = savingIntervalDays > 1 ? `${savingIntervalDays} Hari` : 'Hari';
  const cycleShortLabel = savingIntervalDays > 1 ? `/${savingIntervalDays} hr` : '/hr';

  const [modalVisible, setModalVisible] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [newGoalName, setNewGoalName] = useState('');
  const [newGoalTarget, setNewGoalTarget] = useState('');
  const [newGoalDuration, setNewGoalDuration] = useState('2');
  const [newGoalUnit, setNewGoalUnit] = useState<'month' | 'day' | 'date'>('month');
  const [selectedDeadline, setSelectedDeadline] = useState<Date>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d;
  });
  const [calendarMonth, setCalendarMonth] = useState<{ year: number; month: number }>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  // Withdraw / use saved goal money modal
  const [withdrawGoalId, setWithdrawGoalId] = useState<string | null>(null);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawReason, setWithdrawReason] = useState('');

  // Custom deposit / sisihkan modal
  const [depositModal, setDepositModal] = useState<{
    goalId: string;
    goalName: string;
    minDaily: number;
    remaining: number;
  } | null>(null);
  const [depositAmount, setDepositAmount] = useState('');

  const [feedback, setFeedback] = useState<FeedbackState>({
    visible: false,
    type: 'success',
    title: '',
    message: '',
  });

  const primaryGoal = goals[0];
  const otherGoals = goals.slice(1);

  const primaryPlan = primaryGoal
    ? computeDailyGoalPlan(
        primaryGoal.targetAmount,
        primaryGoal.currentAmount,
        primaryGoal.targetDays ?? 30,
        primaryGoal.lastSavedDateISO,
        totalBalance,
        analytics.monthlyIncome,
        primaryGoal.deadlineISO,
        savingIntervalDays
      )
    : null;

  const cashflowTotal = analytics.monthlyIncome + analytics.monthlyExpense;
  const incomeRatio = cashflowTotal > 0 ? analytics.monthlyIncome / cashflowTotal : 0;
  const incomeDeg = Math.round(incomeRatio * 360);
  const incomePct = cashflowTotal > 0 ? Math.round(incomeRatio * 100) : 0;
  const expensePct = cashflowTotal > 0 ? 100 - incomePct : 0;

  const diffDaysFromToday = (targetDate: Date) => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const targetStart = new Date(
      targetDate.getFullYear(),
      targetDate.getMonth(),
      targetDate.getDate()
    ).getTime();
    return Math.max(1, Math.round((targetStart - todayStart) / (1000 * 60 * 60 * 24)));
  };

  const openCreateGoalModal = () => {
    const defaultDeadline = new Date();
    defaultDeadline.setDate(defaultDeadline.getDate() + 30);
    setEditingGoalId(null);
    setNewGoalName('');
    setNewGoalTarget('');
    setNewGoalDuration('2');
    setNewGoalUnit('month');
    setSelectedDeadline(defaultDeadline);
    setCalendarMonth({ year: defaultDeadline.getFullYear(), month: defaultDeadline.getMonth() });
    setModalVisible(true);
  };

  const openEditGoalModal = (goal: (typeof goals)[number]) => {
    setEditingGoalId(goal.id);
    setNewGoalName(goal.name);
    setNewGoalTarget(formatNumberInput(String(goal.targetAmount)));
    const days = goal.targetDays ?? 30;
    const dl = goal.deadlineISO ? new Date(goal.deadlineISO) : new Date(Date.now() + days * 86400000);
    setSelectedDeadline(dl);
    setCalendarMonth({ year: dl.getFullYear(), month: dl.getMonth() });

    if (days >= 30 && days % 30 === 0) {
      setNewGoalUnit('month');
      setNewGoalDuration(String(days / 30));
    } else {
      setNewGoalUnit('day');
      setNewGoalDuration(String(days));
    }
    setModalVisible(true);
  };

  const confirmDeleteGoal = (goal: (typeof goals)[number]) => {
    Alert.alert(
      'Hapus Target?',
      `Hapus target "${goal.name}"? Riwayat transaksi di Beranda tetap tersimpan.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => deleteGoal(goal.id),
        },
      ]
    );
  };

  const handleAddGoal = () => {
    const target = parseNumberInput(newGoalTarget);
    const dur = Math.max(1, parseInt(newGoalDuration.replace(/\D/g, ''), 10) || 1);
    const targetDays =
      newGoalUnit === 'date'
        ? diffDaysFromToday(selectedDeadline)
        : newGoalUnit === 'month'
        ? dur * 30
        : dur;
    const durationSummary =
      newGoalUnit === 'date'
        ? `${targetDays} hari (${selectedDeadline.toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })})`
        : `${dur} ${newGoalUnit === 'month' ? 'bulan' : 'hari'}`;

    if (!newGoalName.trim() || target <= 0) {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Data Belum Lengkap',
        message: 'Isi nama target dan nominal target tabungan.',
      });
      return;
    }

    if (editingGoalId) {
      updateGoal(editingGoalId, {
        name: newGoalName,
        targetAmount: target,
        targetDays,
      });
      setEditingGoalId(null);
      setModalVisible(false);
      setFeedback({
        visible: true,
        type: 'success',
        title: 'Target Diperbarui',
        message: `Target "${newGoalName.trim()}" diubah ke ${formatIDR(target)} (${durationSummary}).`,
      });
      return;
    }

    addGoal(newGoalName, target, targetDays, 0);
    const dailyMin = Math.ceil(target / targetDays);
    setNewGoalName('');
    setNewGoalTarget('');
    setNewGoalDuration('2');
    setModalVisible(false);
    setFeedback({
      visible: true,
      type: 'success',
      title: 'Target Dibuat',
      message: `Untuk capai ${formatIDR(target)} dalam ${durationSummary}, sisihkan minimal ${formatIDR(dailyMin)}/hari.`,
    });
  };

  const openDepositModal = (
    goalId: string,
    goalName: string,
    minDaily: number,
    remaining: number
  ) => {
    const effectiveMin = Math.min(minDaily, remaining);
    setDepositModal({ goalId, goalName, minDaily: effectiveMin, remaining });
    setDepositAmount(formatNumberInput(String(effectiveMin)));
  };

  const handleConfirmDeposit = () => {
    if (!depositModal) return;
    const amt = parseNumberInput(depositAmount);
    if (amt <= 0) {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Nominal Kosong',
        message: 'Masukkan nominal tabungan yang ingin disisihkan.',
      });
      return;
    }
    if (amt < depositModal.minDaily) {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Di Bawah Minimal Harian',
        message: `Minimal sisihan untuk "${depositModal.goalName}" adalah ${formatIDR(depositModal.minDaily)}.`,
      });
      return;
    }
    if (amt > depositModal.remaining) {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Melebihi Sisa Target',
        message: `Sisa target "${depositModal.goalName}" tinggal ${formatIDR(depositModal.remaining)}.`,
      });
      return;
    }
    if (totalBalance < amt) {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Saldo Tidak Cukup',
        message: `Total saldo saat ini (${formatIDR(totalBalance)}) kurang dari ${formatIDR(amt)}.`,
      });
      return;
    }

    contributeGoal(depositModal.goalId, amt);
    const name = depositModal.goalName;
    setDepositModal(null);
    setDepositAmount('');
    setFeedback({
      visible: true,
      type: 'success',
      title: 'Progres Nabung Tercatat',
      message: `${formatIDR(amt)} berhasil disisihkan dari Total Saldo ke "${name}".`,
    });
  };

  const handleConfirmWithdraw = () => {
    if (!withdrawGoalId) return;
    const goal = goals.find((g) => g.id === withdrawGoalId);
    const amt = parseNumberInput(withdrawAmount);
    if (amt <= 0) {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Nominal Kosong',
        message: 'Masukkan nominal uang tabungan yang terpakai.',
      });
      return;
    }
    if (goal && amt > goal.currentAmount) {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Melebihi Tabungan',
        message: `Saldo tersisih untuk "${goal.name}" hanya ${formatIDR(goal.currentAmount)}.`,
      });
      return;
    }
    if (!withdrawReason.trim()) {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Alasan Wajib Diisi',
        message: 'Tuliskan alasan kenapa uang tabungan ini terpakai.',
      });
      return;
    }

    withdrawGoal(withdrawGoalId, amt, withdrawReason);
    setWithdrawGoalId(null);
    setWithdrawAmount('');
    setWithdrawReason('');
    setFeedback({
      visible: true,
      type: 'info',
      title: 'Penggunaan Tabungan Dicatat',
      message: `${formatIDR(amt)} dicatat terpakai dari tabungan dan masuk ke Riwayat Transaksi.`,
    });
  };

  const previewTargetNum = parseNumberInput(newGoalTarget);
  const previewDurNum = Math.max(1, parseInt(newGoalDuration.replace(/\D/g, ''), 10) || 1);
  const previewDays =
    newGoalUnit === 'date'
      ? diffDaysFromToday(selectedDeadline)
      : newGoalUnit === 'month'
      ? previewDurNum * 30
      : previewDurNum;
  const previewDailyMin = previewTargetNum > 0 ? Math.ceil(previewTargetNum / previewDays) : 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <AppHeader
        title="Target & Cashflow"
        subtitle="Sisihan harian dari total saldo"
      />
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Laporan / Pengingat Progres Nabung Hari Ini */}
        {primaryGoal && primaryPlan && primaryPlan.remaining > 0 && (
          <FadeSlideIn delay={0}>
            <View
              style={[
                styles.reportBanner,
                hasSavedToday ? styles.reportBannerDone : styles.reportBannerWarn,
              ]}
            >
              <View style={styles.reportTop}>
                {hasSavedToday ? (
                  <Feather name="check-circle" size={16} color={THEME.successText} />
                ) : (
                  <LivePulseDot color={THEME.warning} size={9} />
                )}
                <Text
                  style={[
                    styles.reportTitle,
                    { color: hasSavedToday ? THEME.successText : THEME.warningText },
                  ]}
                >
                  {hasSavedToday
                    ? savingIntervalDays > 1
                      ? `Progres Nabung (${savingIntervalDays} Hari) Tercatat`
                      : 'Progres Nabung Hari Ini Tercatat'
                    : savingIntervalDays > 1
                    ? `Waktunya Nabung (Siklus ${savingIntervalDays} Hari)`
                    : 'Belum Ada Progres Nabung Hari Ini'}
                </Text>
              </View>
              <Text
                style={[
                  styles.reportDesc,
                  { color: hasSavedToday ? THEME.successText : THEME.warningText },
                ]}
              >
                {hasSavedToday
                  ? `Bagus! Kamu sudah menyisihkan untuk target "${primaryGoal.name}".`
                  : `Minimal sisihkan ${formatIDR(primaryPlan.cycleRequired)}/${savingIntervalDays > 1 ? `${savingIntervalDays} hari` : 'hari'} dari total saldo agar "${primaryGoal.name}" tercapai tepat waktu.`}
              </Text>
            </View>
          </FadeSlideIn>
        )}

        {/* Primary Goal Card */}
        {!primaryGoal || !primaryPlan ? (
          <FadeSlideIn delay={0}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Belum Ada Target Tabungan</Text>
              <Text style={styles.cardSub}>
                Misal beli FM27 Rp 1.000.000 dalam 2 bulan — aplikasi otomatis menghitung minimal nabung per hari dari total saldo & pemasukanmu.
              </Text>
              <ScalePressable style={styles.modalSaveBtn} onPress={() => setModalVisible(true)}>
                <Text style={styles.modalSaveText}>+ Buat Target Pertama</Text>
              </ScalePressable>
            </View>
          </FadeSlideIn>
        ) : (() => {
          const pct = Math.min(
            100,
            Math.round((primaryGoal.currentAmount / primaryGoal.targetAmount) * 100)
          );
          return (
            <FadeSlideIn delay={50}>
              <View style={styles.heroGoalCard}>
                <View style={styles.goalTop}>
                  <Text style={styles.heroGoalTitle}>{primaryGoal.name}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Pressable onPress={() => openEditGoalModal(primaryGoal)} hitSlop={8}>
                      <Feather name="edit-2" size={14} color={THEME.onPrimaryContainer} />
                    </Pressable>
                    <Pressable onPress={() => confirmDeleteGoal(primaryGoal)} hitSlop={8}>
                      <Feather name="trash-2" size={14} color="#FCA5A5" />
                    </Pressable>
                    <View style={styles.pctBadge}>
                      <Text style={styles.pctBadgeText}>{pct}%</Text>
                    </View>
                  </View>
                </View>

                <Text style={styles.heroGoalAmount}>{formatIDR(primaryGoal.currentAmount)}</Text>
                <Text style={styles.heroGoalTarget}>
                  Target {formatIDR(primaryGoal.targetAmount)} • Kurang{' '}
                  {formatCompactIDR(primaryPlan.remaining)} (sisa {primaryPlan.targetDays} hari)
                </Text>

                <AnimatedProgressBar
                  percentage={pct}
                  color={THEME.onPrimaryContainer}
                  trackColor="rgba(255,255,255,0.2)"
                />

                {/* Daily / Cycle Minimum Breakdown */}
                <View style={styles.dailyBox}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dailyLabel}>Minimal Nabung / {cycleUnitLabel}</Text>
                    <Text style={styles.dailyAmount}>
                      {formatIDR(primaryPlan.cycleRequired)}
                    </Text>
                    <Text style={styles.dailyMeta}>
                      {savingIntervalDays > 1
                        ? `Setara ${formatIDR(primaryPlan.dailyRequired)}/hari`
                        : primaryPlan.incomeSharePct !== null
                        ? `≈ ${primaryPlan.incomeSharePct}% dari pemasukan bulan ini`
                        : `Setara ${formatCompactIDR(primaryPlan.monthlyRequired)}/bln`}
                    </Text>
                  </View>
                  <View style={{ gap: 6 }}>
                    {primaryPlan.remaining > 0 && (
                      <ScalePressable
                        style={styles.quickDepositBtn}
                        onPress={() =>
                          openDepositModal(
                            primaryGoal.id,
                            primaryGoal.name,
                            primaryPlan.cycleRequired,
                            primaryPlan.remaining
                          )
                        }
                      >
                        <Text style={styles.quickDepositText}>Sisihkan</Text>
                      </ScalePressable>
                    )}
                    {primaryGoal.currentAmount > 0 && (
                      <Pressable
                        style={styles.withdrawSmallBtn}
                        onPress={() => {
                          setWithdrawGoalId(primaryGoal.id);
                          setWithdrawAmount('');
                          setWithdrawReason('');
                        }}
                      >
                        <Text style={styles.withdrawSmallText}>Pakai Tabungan</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              </View>
            </FadeSlideIn>
          );
        })()}

        {/* Cashflow Bulan Ini (Donut Chart) */}
        <FadeSlideIn delay={100}>
          <View style={styles.card}>
            <View style={styles.cashflowHeader}>
              <Text style={styles.cardTitle}>Cashflow Bulan Ini</Text>
              <View
                style={[
                  styles.cashflowBadge,
                  {
                    backgroundColor:
                      analytics.netCashflow >= 0 ? THEME.successBg : THEME.errorBg,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.cashflowBadgeText,
                    {
                      color: analytics.netCashflow >= 0 ? THEME.successText : THEME.errorText,
                    },
                  ]}
                >
                  {analytics.netCashflow >= 0 ? 'Surplus' : 'Defisit'}
                </Text>
              </View>
            </View>

            <View style={styles.donutRow}>
              <View
                style={[
                  styles.donutOuter,
                  {
                    backgroundColor:
                      cashflowTotal > 0 ? THEME.error : THEME.surfaceMuted,
                  },
                ]}
              >
                {cashflowTotal > 0 && incomeDeg > 0 && (
                  <>
                    <View style={styles.donutHalfRightClip}>
                      <View
                        style={[
                          styles.donutSpinner,
                          {
                            transform: [
                              { rotate: `${Math.min(incomeDeg, 180) - 180}deg` },
                            ],
                          },
                        ]}
                      >
                        <View style={styles.donutRightFill} />
                      </View>
                    </View>
                    {incomeDeg > 180 && (
                      <View style={styles.donutHalfLeftClip}>
                        <View
                          style={[
                            styles.donutLeftSpinner,
                            {
                              transform: [{ rotate: `${incomeDeg - 360}deg` }],
                            },
                          ]}
                        >
                          <View style={styles.donutLeftFill} />
                        </View>
                      </View>
                    )}
                  </>
                )}
                <View style={styles.donutHole}>
                  <Text style={styles.donutCenterLabel}>
                    {analytics.netCashflow >= 0 ? 'Surplus' : 'Defisit'}
                  </Text>
                  <Text
                    style={[
                      styles.donutCenterValue,
                      {
                        color:
                          analytics.netCashflow >= 0 ? THEME.success : THEME.error,
                      },
                    ]}
                  >
                    {formatCompactIDR(Math.abs(analytics.netCashflow))}
                  </Text>
                </View>
              </View>

              <View style={styles.legendCol}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: THEME.success }]} />
                  <View style={styles.legendTextWrap}>
                    <Text style={styles.legendLabel}>Pemasukan ({incomePct}%)</Text>
                    <Text style={styles.legendAmount}>
                      {formatIDR(analytics.monthlyIncome)}
                    </Text>
                  </View>
                </View>

                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: THEME.error }]} />
                  <View style={styles.legendTextWrap}>
                    <Text style={styles.legendLabel}>Pengeluaran ({expensePct}%)</Text>
                    <Text style={styles.legendAmount}>
                      {formatIDR(analytics.monthlyExpense)}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </View>
        </FadeSlideIn>

        {/* Target Lainnya */}
        {primaryGoal && (
          <FadeSlideIn delay={140}>
            <View style={styles.card}>
              <View style={styles.otherHeaderRow}>
                <Text style={styles.cardTitle}>Target Lainnya</Text>
                <ScalePressable style={styles.addSmallBtn} onPress={openCreateGoalModal}>
                  <Feather name="plus" size={14} color={THEME.primary} />
                  <Text style={styles.addSmallText}>Tambah</Text>
                </ScalePressable>
              </View>

              {otherGoals.length === 0 ? (
                <Text style={styles.emptyOtherText}>Belum ada target tambahan.</Text>
              ) : (
                otherGoals.map((g) => {
                  const pct = Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100));
                  const plan = computeDailyGoalPlan(
                    g.targetAmount,
                    g.currentAmount,
                    g.targetDays ?? 30,
                    g.lastSavedDateISO,
                    totalBalance,
                    analytics.monthlyIncome,
                    g.deadlineISO,
                    savingIntervalDays
                  );
                  return (
                    <View key={g.id} style={styles.otherGoalItem}>
                      <View style={styles.goalTop}>
                        <Text style={styles.otherGoalName}>{g.name}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <Pressable onPress={() => openEditGoalModal(g)} hitSlop={8}>
                            <Feather name="edit-2" size={13} color={THEME.textMuted} />
                          </Pressable>
                          <Pressable onPress={() => confirmDeleteGoal(g)} hitSlop={8}>
                            <Feather name="trash-2" size={13} color={THEME.error} />
                          </Pressable>
                          <Text style={styles.otherGoalPct}>{pct}%</Text>
                        </View>
                      </View>
                      <AnimatedProgressBar
                        percentage={pct}
                        color={THEME.primary}
                        trackColor={THEME.surfaceMuted}
                        height={7}
                      />
                      <View style={styles.otherGoalFoot}>
                        <Text style={styles.otherGoalSub}>
                          {formatCompactIDR(g.currentAmount)} / {formatCompactIDR(g.targetAmount)} · Min {formatCompactIDR(plan.cycleRequired)}{cycleShortLabel}
                        </Text>
                        <View style={{ flexDirection: 'row', gap: 10 }}>
                          {g.currentAmount > 0 && (
                            <Pressable
                              onPress={() => {
                                setWithdrawGoalId(g.id);
                                setWithdrawAmount('');
                                setWithdrawReason('');
                              }}
                            >
                              <Text style={[styles.depositLink, { color: THEME.error }]}>
                                Pakai
                              </Text>
                            </Pressable>
                          )}
                          {plan.remaining > 0 && (
                            <Pressable
                              onPress={() =>
                                openDepositModal(
                                  g.id,
                                  g.name,
                                  plan.cycleRequired,
                                  plan.remaining
                                )
                              }
                            >
                              <Text style={styles.depositLink}>Sisihkan</Text>
                            </Pressable>
                          )}
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </FadeSlideIn>
        )}
      </ScrollView>

      {/* Modal Tambah Target */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.cardTitle}>
                {editingGoalId ? 'Edit Target Tabungan' : 'Buat Target Tabungan'}
              </Text>
              <Pressable onPress={() => setModalVisible(false)}>
                <Feather name="x" size={20} color={THEME.textMuted} />
              </Pressable>
            </View>

            <TextInput
              style={styles.modalInput}
              placeholder="Nama target (misal: Beli FM27)"
              placeholderTextColor="#94A3B8"
              value={newGoalName}
              onChangeText={setNewGoalName}
            />
            <TextInput
              style={styles.modalInput}
              keyboardType="numeric"
              placeholder="Harga / Nominal target (misal: 1.000.000)"
              placeholderTextColor="#94A3B8"
              value={newGoalTarget}
              onChangeText={(t) => setNewGoalTarget(formatNumberInput(t))}
            />

            <Text style={styles.fieldLabel}>Target tercapai dalam:</Text>
            <View style={styles.durationRow}>
              {newGoalUnit !== 'date' && (
                <TextInput
                  style={[styles.modalInput, { flex: 0.36, textAlign: 'center' }]}
                  keyboardType="numeric"
                  value={newGoalDuration}
                  onChangeText={(t) => setNewGoalDuration(t.replace(/\D/g, ''))}
                  placeholder="2"
                />
              )}
              <View style={[styles.toggleWrap, { flex: 1 }]}>
                {(
                  [
                    { key: 'month', label: 'Bulan' },
                    { key: 'day', label: 'Hari' },
                    { key: 'date', label: 'Tanggal' },
                  ] as const
                ).map((opt) => (
                  <Pressable
                    key={opt.key}
                    style={[styles.toggleBtn, newGoalUnit === opt.key && styles.toggleBtnActive]}
                    onPress={() => {
                      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                      setNewGoalUnit(opt.key);
                    }}
                  >
                    <Text
                      style={[
                        styles.toggleText,
                        newGoalUnit === opt.key && styles.toggleTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {newGoalUnit === 'date' && (() => {
              const now = new Date();
              const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
              const { year, month } = calendarMonth;
              const firstWeekday = new Date(year, month, 1).getDay();
              const daysInMonth = new Date(year, month + 1, 0).getDate();
              const canGoPrev =
                year > now.getFullYear() || (year === now.getFullYear() && month > now.getMonth());
              const monthLabel = new Date(year, month, 1).toLocaleDateString('id-ID', {
                month: 'long',
                year: 'numeric',
              });
              const cells: (number | null)[] = [
                ...Array(firstWeekday).fill(null),
                ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
              ];

              return (
                <View style={styles.calendarBox}>
                  <View style={styles.calHeader}>
                    <Pressable
                      disabled={!canGoPrev}
                      onPress={() => {
                        const prev = new Date(year, month - 1, 1);
                        setCalendarMonth({ year: prev.getFullYear(), month: prev.getMonth() });
                      }}
                      hitSlop={8}
                      style={{ opacity: canGoPrev ? 1 : 0.3 }}
                    >
                      <Feather name="chevron-left" size={18} color={THEME.text} />
                    </Pressable>
                    <Text style={styles.calMonthTitle}>{monthLabel}</Text>
                    <Pressable
                      onPress={() => {
                        const next = new Date(year, month + 1, 1);
                        setCalendarMonth({ year: next.getFullYear(), month: next.getMonth() });
                      }}
                      hitSlop={8}
                    >
                      <Feather name="chevron-right" size={18} color={THEME.text} />
                    </Pressable>
                  </View>

                  <View style={styles.calWeekRow}>
                    {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((d) => (
                      <Text key={d} style={styles.calWeekLabel}>
                        {d}
                      </Text>
                    ))}
                  </View>

                  <View style={styles.calGrid}>
                    {cells.map((day, idx) => {
                      if (day === null) {
                        return <View key={`empty-${idx}`} style={styles.calCell} />;
                      }
                      const cellDate = new Date(year, month, day);
                      const isDisabled = cellDate.getTime() <= todayStart;
                      const isSelected =
                        selectedDeadline.getFullYear() === year &&
                        selectedDeadline.getMonth() === month &&
                        selectedDeadline.getDate() === day;
                      return (
                        <Pressable
                          key={`day-${day}`}
                          disabled={isDisabled}
                          style={[
                            styles.calCell,
                            isSelected && styles.calCellSelected,
                            isDisabled && { opacity: 0.25 },
                          ]}
                          onPress={() => setSelectedDeadline(cellDate)}
                        >
                          <Text
                            style={[styles.calDayText, isSelected && styles.calDayTextSelected]}
                          >
                            {day}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <Text style={styles.calSummary}>
                    Tercapai pada{' '}
                    {selectedDeadline.toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}{' '}
                    ({previewDays} hari lagi)
                  </Text>
                </View>
              );
            })()}

            {previewDailyMin > 0 && (
              <View style={styles.previewBox}>
                <Text style={styles.previewText}>
                  Minimal nabung: <Text style={{ fontWeight: '800' }}>{formatIDR(previewDailyMin)} / hari</Text>
                </Text>
              </View>
            )}

            <ScalePressable style={styles.modalSaveBtn} onPress={handleAddGoal}>
              <Text style={styles.modalSaveText}>Simpan Target</Text>
            </ScalePressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal Sisihkan Tabungan (minimal sesuai target harian) */}
      <Modal visible={depositModal !== null} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.cardTitle}>Sisihkan Tabungan</Text>
              <Pressable onPress={() => setDepositModal(null)}>
                <Feather name="x" size={20} color={THEME.textMuted} />
              </Pressable>
            </View>
            {depositModal && (
              <Text style={styles.cardSub}>
                Target: {depositModal.goalName} · Minimal hari ini{' '}
                <Text style={{ fontWeight: '800', color: THEME.primary }}>
                  {formatIDR(depositModal.minDaily)}
                </Text>
              </Text>
            )}
            <TextInput
              style={styles.modalInput}
              keyboardType="numeric"
              placeholder="Nominal sisihan (Rp)"
              placeholderTextColor="#94A3B8"
              value={depositAmount}
              onChangeText={(t) => setDepositAmount(formatNumberInput(t))}
              autoFocus
            />
            <ScalePressable style={styles.modalSaveBtn} onPress={handleConfirmDeposit}>
              <Text style={styles.modalSaveText}>Sisihkan Sekarang</Text>
            </ScalePressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal Pakai Uang Tabungan */}
      <Modal visible={withdrawGoalId !== null} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.cardTitle}>Catat Pengeluaran Tabungan</Text>
              <Pressable onPress={() => setWithdrawGoalId(null)}>
                <Feather name="x" size={20} color={THEME.textMuted} />
              </Pressable>
            </View>
            <Text style={styles.cardSub}>
              Uang tabungan yang terpakai akan mengurangi target dan dicatat ke Riwayat.
            </Text>
            <TextInput
              style={styles.modalInput}
              keyboardType="numeric"
              placeholder="Nominal terpakai (Rp)"
              placeholderTextColor="#94A3B8"
              value={withdrawAmount}
              onChangeText={(t) => setWithdrawAmount(formatNumberInput(t))}
              autoFocus
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Alasan terpakai (misal: Keperluan mendadak / servis)"
              placeholderTextColor="#94A3B8"
              value={withdrawReason}
              onChangeText={setWithdrawReason}
            />
            <ScalePressable
              style={[styles.modalSaveBtn, { backgroundColor: THEME.error }]}
              onPress={handleConfirmWithdraw}
            >
              <Text style={styles.modalSaveText}>Catat Pengeluaran Tabungan</Text>
            </ScalePressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <FeedbackModal
        state={feedback}
        onClose={() => setFeedback((prev) => ({ ...prev, visible: false }))}
      />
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
  reportBanner: {
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
  },
  reportBannerWarn: {
    backgroundColor: THEME.warningBg,
    borderColor: '#FDE68A',
  },
  reportBannerDone: {
    backgroundColor: THEME.successBg,
    borderColor: '#A7F3D0',
  },
  reportTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  reportTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  reportDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  heroGoalCard: {
    backgroundColor: THEME.primary,
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
  },
  goalTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  heroGoalTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    flex: 1,
  },
  pctBadge: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pctBadgeText: {
    color: THEME.onPrimaryContainer,
    fontSize: 11,
    fontWeight: '700',
  },
  heroGoalAmount: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '800',
  },
  heroGoalTarget: {
    color: '#D5F5EF',
    fontSize: 12,
    marginTop: 4,
    marginBottom: 12,
  },
  dailyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(0,0,0,0.2)',
    padding: 12,
    borderRadius: 14,
    marginTop: 14,
  },
  dailyLabel: {
    color: '#D5F5EF',
    fontSize: 11,
    fontWeight: '600',
  },
  dailyAmount: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  dailyMeta: {
    color: '#A3FAEF',
    fontSize: 10,
    marginTop: 2,
  },
  quickDepositBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickDepositText: {
    color: THEME.primary,
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
  },
  withdrawSmallBtn: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    alignItems: 'center',
  },
  withdrawSmallText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  card: {
    backgroundColor: THEME.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: THEME.text,
  },
  cardSub: {
    fontSize: 12,
    color: THEME.textMuted,
    marginTop: 2,
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.secondary,
    marginBottom: 6,
  },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.background,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  rpPrefix: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.textMuted,
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 16,
    fontWeight: '700',
    color: THEME.text,
  },
  cashflowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  cashflowBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  cashflowBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  donutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  donutOuter: {
    width: 112,
    height: 112,
    borderRadius: 56,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  donutHalfRightClip: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 56,
    height: 112,
    overflow: 'hidden',
  },
  donutHalfLeftClip: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 56,
    height: 112,
    overflow: 'hidden',
  },
  donutSpinner: {
    position: 'absolute',
    top: 0,
    left: -56,
    width: 112,
    height: 112,
  },
  donutLeftSpinner: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 112,
    height: 112,
  },
  donutRightFill: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 56,
    height: 112,
    backgroundColor: THEME.success,
  },
  donutLeftFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 56,
    height: 112,
    backgroundColor: THEME.success,
  },
  donutHole: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: THEME.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  donutCenterLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: THEME.textMuted,
  },
  donutCenterValue: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 1,
  },
  legendCol: {
    flex: 1,
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendTextWrap: {
    flex: 1,
  },
  legendLabel: {
    fontSize: 11,
    color: THEME.textMuted,
    fontWeight: '600',
  },
  legendAmount: {
    fontSize: 14,
    fontWeight: '800',
    color: THEME.text,
    marginTop: 1,
  },
  otherHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  addSmallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E6F4F1',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  addSmallText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.primary,
  },
  emptyOtherText: {
    fontSize: 12,
    color: THEME.textMuted,
    textAlign: 'center',
    paddingVertical: 8,
  },
  otherGoalItem: {
    backgroundColor: THEME.background,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  otherGoalName: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.text,
    flex: 1,
  },
  otherGoalPct: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.primary,
  },
  otherGoalFoot: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  otherGoalSub: {
    fontSize: 11,
    color: THEME.textMuted,
    flex: 1,
  },
  depositLink: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.primary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: THEME.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    paddingBottom: 32,
    gap: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  modalInput: {
    backgroundColor: THEME.background,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: THEME.text,
  },
  durationRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  toggleWrap: {
    flexDirection: 'row',
    backgroundColor: THEME.surfaceMuted,
    padding: 4,
    borderRadius: 12,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  toggleBtnActive: {
    backgroundColor: THEME.surface,
  },
  toggleText: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.textMuted,
  },
  toggleTextActive: {
    color: THEME.primary,
    fontWeight: '700',
  },
  previewBox: {
    backgroundColor: '#E6F4F1',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  previewText: {
    fontSize: 13,
    color: THEME.primary,
  },
  modalSaveBtn: {
    backgroundColor: THEME.primary,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  modalSaveText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  calendarBox: {
    backgroundColor: THEME.background,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  calHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  calMonthTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.text,
  },
  calWeekRow: {
    flexDirection: 'row',
  },
  calWeekLabel: {
    width: '14.285%',
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '700',
    color: THEME.textMuted,
  },
  calGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calCell: {
    width: '14.285%',
    aspectRatio: 1.25,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  calCellSelected: {
    backgroundColor: THEME.primary,
  },
  calDayText: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.text,
  },
  calDayTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  calSummary: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.primary,
    textAlign: 'center',
    marginTop: 2,
  },
});
