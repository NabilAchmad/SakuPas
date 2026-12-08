import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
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
import { AnimatedProgressBar, FadeSlideIn, ScalePressable } from '../../components/AnimatedViews';
import { AppHeader } from '../../components/AppHeader';
import { FeedbackModal, FeedbackState } from '../../components/FeedbackModal';
import { useFinance } from '../../store/FinanceContext';
import { THEME } from '../../theme/colors';
import { BudgetBucket } from '../../types/finance';
import {
  calculatePeriodBudget,
  formatIDR,
  formatNumberInput,
  parseNumberInput,
} from '../../utils/financeEngine';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const BUCKET_DESC: Record<BudgetBucket, string> = {
  needs: 'Makan, transport, tagihan',
  wants: 'Jajan & kopi, belanja, hiburan',
  savings: 'Sisihan & tabungan',
};

const STATUS_STYLE = {
  aman: { bg: THEME.successBg, text: THEME.successText, bar: THEME.success, label: 'Aman' },
  waspada: { bg: THEME.warningBg, text: THEME.warningText, bar: THEME.warning, label: 'Waspada' },
  overbudget: { bg: THEME.errorBg, text: THEME.errorText, bar: THEME.error, label: 'Overbudget' },
};

export default function BudgetScreen() {
  const { budgetRule, updateBudgetRule, analytics, transactions, categories, goals, useSavings } =
    useFinance();

  const [selectedBucket, setSelectedBucket] = useState<BudgetBucket | null>(null);
  const [showWithdrawForm, setShowWithdrawForm] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawReason, setWithdrawReason] = useState('');

  const [mode, setMode] = useState<'503020' | 'custom'>(
    budgetRule.needsPct === 50 && budgetRule.wantsPct === 30 ? '503020' : 'custom'
  );
  const [limitInput, setLimitInput] = useState(
    formatNumberInput(String(budgetRule.monthlyBudgetLimit))
  );

  useEffect(() => {
    setLimitInput(formatNumberInput(String(budgetRule.monthlyBudgetLimit)));
  }, [budgetRule.monthlyBudgetLimit]);
  const [needsInput, setNeedsInput] = useState(String(budgetRule.needsPct));
  const [wantsInput, setWantsInput] = useState(String(budgetRule.wantsPct));
  const [savingsInput, setSavingsInput] = useState(String(budgetRule.savingsPct));

  // Period budget calculator state (e.g. 100rb / 3 hari or 500rb / 1 bulan)
  const [periodAmount, setPeriodAmount] = useState('');
  const [periodDuration, setPeriodDuration] = useState('1');
  const [periodUnit, setPeriodUnit] = useState<'day' | 'month'>('month');

  const [feedback, setFeedback] = useState<FeedbackState>({
    visible: false,
    type: 'success',
    title: '',
    message: '',
  });

  const handleSelect503020 = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setMode('503020');
    setNeedsInput('50');
    setWantsInput('30');
    setSavingsInput('20');
    updateBudgetRule({ needsPct: 50, wantsPct: 30, savingsPct: 20 });
  };

  const handleSaveCustom = () => {
    const limit = parseNumberInput(limitInput);
    const n = parseInt(needsInput, 10) || 0;
    const w = parseInt(wantsInput, 10) || 0;
    const s = parseInt(savingsInput, 10) || 0;
    if (limit <= 0) {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Nominal Tidak Valid',
        message: 'Masukkan batas budget bulanan lebih dari Rp 0.',
      });
      return;
    }
    if (n + w + s !== 100) {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Total Harus 100%',
        message: `Total persentase saat ini ${n + w + s}%. Pastikan Needs + Wants + Savings = 100%.`,
      });
      return;
    }
    updateBudgetRule({
      monthlyBudgetLimit: limit,
      needsPct: n,
      wantsPct: w,
      savingsPct: s,
      savingIntervalDays: 1,
    });
    setFeedback({
      visible: true,
      type: 'success',
      title: 'Budget Diperbarui',
      message: `Batas pengeluaran bulanan ${formatIDR(limit)} (${n}/${w}/${s}) berhasil diterapkan.`,
    });
  };

  const parsedPeriodAmt = parseNumberInput(periodAmount);
  const parsedDuration = Math.max(1, parseInt(periodDuration.replace(/\D/g, ''), 10) || 1);
  const activeSavingsPct = parseInt(savingsInput, 10) || budgetRule.savingsPct;
  const periodCalc = calculatePeriodBudget(
    parsedPeriodAmt,
    parsedDuration,
    periodUnit,
    activeSavingsPct
  );

  const handleApplyPeriodBudget = () => {
    if (parsedPeriodAmt <= 0) {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Nominal Kosong',
        message: 'Masukkan nominal dana yang diterima (misal 100.000 atau 500.000).',
      });
      return;
    }
    setLimitInput(formatNumberInput(String(periodCalc.monthlyEquivalent)));
    updateBudgetRule({
      monthlyBudgetLimit: periodCalc.monthlyEquivalent,
      monthlySavingsTarget: periodCalc.monthlySavings,
      savingIntervalDays: periodUnit === 'day' ? parsedDuration : 1,
    });
    const unitLabel = periodUnit === 'day' ? 'hari' : 'bulan';
    setFeedback({
      visible: true,
      type: 'success',
      title: 'Budget Periode Diterapkan',
      message: `Dari ${formatIDR(parsedPeriodAmt)} / ${parsedDuration} ${unitLabel}, jatah jajan amanmu ${formatIDR(periodCalc.dailySpendable)}/hari dan tabungan ${formatIDR(periodCalc.periodSavings)}.`,
    });
  };

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const bucketTransactions = useMemo(() => {
    if (!selectedBucket) return [];
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();

    return transactions.filter((tx) => {
      const d = new Date(tx.dateISO);
      if (d.getFullYear() !== y || d.getMonth() !== m) return false;
      if (tx.type !== 'expense') return false;

      if (selectedBucket === 'savings') {
        if (tx.isSavingsUsage) return true;
        return (categoryMap.get(tx.categoryId)?.bucket ?? 'wants') === 'savings';
      }

      if (tx.isSavingsUsage) return false;
      return (categoryMap.get(tx.categoryId)?.bucket ?? 'wants') === selectedBucket;
    });
  }, [selectedBucket, transactions, categoryMap]);

  const openBucketDetail = (bucket: BudgetBucket) => {
    setSelectedBucket(bucket);
    setShowWithdrawForm(false);
    setWithdrawAmount('');
    setWithdrawReason('');
  };

  const handleConfirmSavingsWithdraw = () => {
    const amt = parseNumberInput(withdrawAmount);
    const availableSavings = analytics.bucketStatus.savings.spent;

    if (amt <= 0) {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Nominal Kosong',
        message: 'Masukkan nominal tabungan yang terpakai.',
      });
      return;
    }
    if (amt > availableSavings) {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Melebihi Saldo Tabungan',
        message: `Saldo tabungan bulan ini tersisa ${formatIDR(availableSavings)}.`,
      });
      return;
    }
    if (!withdrawReason.trim()) {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Alasan Belum Diisi',
        message: 'Isi keperluan pemakaian tabungan agar tercatat rapi.',
      });
      return;
    }

    useSavings(amt, withdrawReason);
    const primaryGoalName = goals[0]?.name;
    setShowWithdrawForm(false);
    setWithdrawAmount('');
    setWithdrawReason('');
    setSelectedBucket(null);
    setFeedback({
      visible: true,
      type: 'success',
      title: 'Pemakaian Tabungan Tercatat',
      message: primaryGoalName
        ? `${formatIDR(amt)} dikurangi dari Tabungan & Target "${primaryGoalName}".`
        : `${formatIDR(amt)} dikurangi dari Tabungan bulan ini.`,
    });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <AppHeader
        title="Alokasi Budget"
        subtitle={`Batas Bulanan: ${formatIDR(budgetRule.monthlyBudgetLimit)}`}
      />
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Kalkulator Budget per Periode (Hari / Bulan) */}
        <FadeSlideIn delay={0}>
          <View style={styles.card}>
            <Text style={styles.periodTitle}>Hitung Budget Periode</Text>
            <Text style={styles.periodSub}>Contoh: 100rb / 3 hari</Text>

            <Text style={styles.fieldLabel}>Nominal Dana Masuk (Rp)</Text>
            <TextInput
              style={[styles.input, { marginBottom: 10 }]}
              keyboardType="numeric"
              value={periodAmount}
              onChangeText={(t) => setPeriodAmount(formatNumberInput(t))}
              placeholder="Contoh: 500.000"
              placeholderTextColor="#94A3B8"
            />

            <Text style={styles.fieldLabel}>Untuk Berapa Lama?</Text>
            <View style={styles.durationRow}>
              <TextInput
                style={[styles.input, { flex: 0.4, textAlign: 'center' }]}
                keyboardType="numeric"
                value={periodDuration}
                onChangeText={(t) => setPeriodDuration(t.replace(/\D/g, ''))}
                placeholder="1"
              />
              <View style={[styles.toggleWrap, { flex: 1, marginBottom: 0 }]}>
                <Pressable
                  style={[styles.toggleBtn, periodUnit === 'day' && styles.toggleBtnActive]}
                  onPress={() => {
                    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                    setPeriodUnit('day');
                  }}
                >
                  <Text
                    style={[styles.toggleText, periodUnit === 'day' && styles.toggleTextActive]}
                  >
                    Hari
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.toggleBtn, periodUnit === 'month' && styles.toggleBtnActive]}
                  onPress={() => {
                    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                    setPeriodUnit('month');
                  }}
                >
                  <Text
                    style={[styles.toggleText, periodUnit === 'month' && styles.toggleTextActive]}
                  >
                    Bulan
                  </Text>
                </Pressable>
              </View>
            </View>

            {parsedPeriodAmt > 0 && (
              <View style={styles.periodResultBox}>
                <View style={styles.periodResultRow}>
                  <Text style={styles.periodResultLabel}>Aman Jajan / Hari</Text>
                  <Text style={styles.periodResultVal}>
                    {formatIDR(periodCalc.dailySpendable)}
                  </Text>
                </View>
                <View style={styles.periodResultRow}>
                  <Text style={styles.periodResultLabel}>
                    Target Tabung ({activeSavingsPct}%)
                  </Text>
                  <Text style={[styles.periodResultVal, { color: THEME.success }]}>
                    {formatIDR(periodCalc.periodSavings)} / {parsedDuration}{' '}
                    {periodUnit === 'day' ? 'hari' : 'bln'}
                  </Text>
                </View>
                <View style={styles.periodResultRow}>
                  <Text style={styles.periodResultLabel}>Setara Budget / Bulan</Text>
                  <Text style={styles.periodResultSub}>
                    {formatIDR(periodCalc.monthlyEquivalent)}
                  </Text>
                </View>
              </View>
            )}

            <ScalePressable
              style={[styles.saveBtn, { marginTop: 12, alignItems: 'center' }]}
              onPress={handleApplyPeriodBudget}
            >
              <Text style={styles.saveBtnText}>Terapkan ke Budget & Tabungan</Text>
            </ScalePressable>
          </View>
        </FadeSlideIn>

        {/* 50/30/20 vs Custom Toggle */}
        <View style={styles.toggleWrap}>
          <Pressable
            style={[styles.toggleBtn, mode === '503020' && styles.toggleBtnActive]}
            onPress={handleSelect503020}
          >
            <Text style={[styles.toggleText, mode === '503020' && styles.toggleTextActive]}>
              50 / 30 / 20
            </Text>
          </Pressable>
          <Pressable
            style={[styles.toggleBtn, mode === 'custom' && styles.toggleBtnActive]}
            onPress={() => {
              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              setMode('custom');
            }}
          >
            <Text style={[styles.toggleText, mode === 'custom' && styles.toggleTextActive]}>
              Custom
            </Text>
          </Pressable>
        </View>

        {/* Budget Limit & Custom Percentages */}
        <View style={styles.card}>
          <Text style={styles.fieldLabel}>Batas Pengeluaran Bulanan (Rp)</Text>
          <View style={styles.limitRow}>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={limitInput}
              onChangeText={(t) => setLimitInput(formatNumberInput(t))}
              placeholder="3.500.000"
            />
            <ScalePressable style={styles.saveBtn} onPress={handleSaveCustom}>
              <Text style={styles.saveBtnText}>Terapkan</Text>
            </ScalePressable>
          </View>

          {mode === 'custom' && (
            <View style={styles.pctRow}>
              <View style={styles.pctCol}>
                <Text style={styles.pctLabel}>Needs (%)</Text>
                <TextInput
                  style={styles.pctInput}
                  keyboardType="numeric"
                  value={needsInput}
                  onChangeText={setNeedsInput}
                />
              </View>
              <View style={styles.pctCol}>
                <Text style={styles.pctLabel}>Wants (%)</Text>
                <TextInput
                  style={styles.pctInput}
                  keyboardType="numeric"
                  value={wantsInput}
                  onChangeText={setWantsInput}
                />
              </View>
              <View style={styles.pctCol}>
                <Text style={styles.pctLabel}>Savings (%)</Text>
                <TextInput
                  style={styles.pctInput}
                  keyboardType="numeric"
                  value={savingsInput}
                  onChangeText={setSavingsInput}
                />
              </View>
            </View>
          )}
        </View>

        {/* 3 Bucket Cards */}
        {(['needs', 'wants', 'savings'] as BudgetBucket[]).map((bucket, idx) => {
          const info = analytics.bucketStatus[bucket];
          const st = STATUS_STYLE[info.status];
          const pctUsed = Math.round(info.ratio * 100);
          const pctFill = Math.min(100, pctUsed);
          const remaining = info.limit - info.spent;
          const pctConfig =
            bucket === 'needs'
              ? budgetRule.needsPct
              : bucket === 'wants'
              ? budgetRule.wantsPct
              : budgetRule.savingsPct;

          return (
            <FadeSlideIn key={bucket} delay={idx * 70}>
              <Pressable
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}
                onPress={() => openBucketDetail(bucket)}
              >
                <View style={styles.bucketTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.bucketTitle}>
                      {info.label.split(' (')[0]} ({pctConfig}%)
                    </Text>
                    <Text style={styles.bucketDesc}>{BUCKET_DESC[bucket]}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <View style={[styles.badge, { backgroundColor: st.bg }]}>
                      <Text style={[styles.badgeText, { color: st.text }]}>{st.label}</Text>
                    </View>
                    <Feather name="chevron-right" size={16} color={THEME.textMuted} />
                  </View>
                </View>

                <View style={styles.amountRow}>
                  <Text style={styles.spentVal}>{formatIDR(info.spent)}</Text>
                  <Text style={styles.limitVal}>dari {formatIDR(info.limit)}</Text>
                </View>

                <AnimatedProgressBar
                  percentage={pctFill}
                  color={st.bar}
                  trackColor={THEME.surfaceMuted}
                />

                <View style={styles.bucketFoot}>
                  <Text style={styles.footText}>{pctUsed}% terpakai</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    {bucket === 'savings' && (
                      <Pressable
                        style={styles.nabungQuickBtn}
                        onPress={(e) => {
                          e.stopPropagation();
                          router.push({
                            pathname: '/(tabs)/input',
                            params: { defaultCategory: 'saving_tx' },
                          });
                        }}
                      >
                        <Feather name="plus" size={12} color={THEME.primary} />
                        <Text style={styles.nabungQuickText}>Nabung</Text>
                      </Pressable>
                    )}
                    <Text
                      style={[
                        styles.footText,
                        { color: remaining < 0 ? THEME.error : THEME.primary, fontWeight: '700' },
                      ]}
                    >
                      {remaining < 0
                        ? `Over ${formatIDR(Math.abs(remaining))}`
                        : `Sisa ${formatIDR(remaining)}`}
                    </Text>
                  </View>
                </View>
              </Pressable>
            </FadeSlideIn>
          );
        })}
      </ScrollView>

      {/* Modal Detail Pengeluaran per Bucket */}
      <Modal
        visible={selectedBucket !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedBucket(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalCard}>
            {selectedBucket && (
              <>
                <View style={styles.modalHeader}>
                  <View>
                    <Text style={styles.modalTitle}>
                      {analytics.bucketStatus[selectedBucket].label.split(' (')[0]} Bulan Ini
                    </Text>
                    <Text style={styles.modalSubtitle}>
                      Total:{' '}
                      <Text style={{ fontWeight: '800', color: THEME.primary }}>
                        {formatIDR(analytics.bucketStatus[selectedBucket].spent)}
                      </Text>
                    </Text>
                  </View>
                  <Pressable onPress={() => setSelectedBucket(null)} hitSlop={8}>
                    <Feather name="x" size={20} color={THEME.textMuted} />
                  </Pressable>
                </View>

                {selectedBucket === 'savings' && !showWithdrawForm && (
                  <ScalePressable
                    style={styles.useSavingsBtn}
                    onPress={() => setShowWithdrawForm(true)}
                  >
                    <Feather name="arrow-up-right" size={15} color="#FFFFFF" />
                    <Text style={styles.useSavingsBtnText}>Pakai Tabungan</Text>
                  </ScalePressable>
                )}

                {selectedBucket === 'savings' && showWithdrawForm && (
                  <View style={styles.withdrawBox}>
                    <Text style={styles.withdrawTitle}>Catat Pemakaian Tabungan</Text>
                    {goals[0] && (
                      <Text style={styles.withdrawSyncNote}>
                        Otomatis mengurangi Target &ldquo;{goals[0].name}&rdquo;.
                      </Text>
                    )}
                    <View style={styles.withdrawInputRow}>
                      <Text style={styles.withdrawRp}>Rp</Text>
                      <TextInput
                        style={styles.withdrawInput}
                        keyboardType="numeric"
                        placeholder="Nominal terpakai"
                        placeholderTextColor={THEME.textMuted}
                        value={withdrawAmount}
                        onChangeText={(t) => setWithdrawAmount(formatNumberInput(t))}
                      />
                    </View>
                    <TextInput
                      style={styles.withdrawReasonInput}
                      placeholder="Keperluan (misal servis motor)"
                      placeholderTextColor={THEME.textMuted}
                      value={withdrawReason}
                      onChangeText={setWithdrawReason}
                    />
                    <View style={styles.withdrawActions}>
                      <Pressable
                        style={styles.withdrawCancelBtn}
                        onPress={() => setShowWithdrawForm(false)}
                      >
                        <Text style={styles.withdrawCancelText}>Batal</Text>
                      </Pressable>
                      <ScalePressable
                        style={styles.withdrawSaveBtn}
                        onPress={handleConfirmSavingsWithdraw}
                      >
                        <Text style={styles.withdrawSaveText}>Simpan</Text>
                      </ScalePressable>
                    </View>
                  </View>
                )}

                <ScrollView
                  style={styles.txList}
                  showsVerticalScrollIndicator={false}
                >
                  {bucketTransactions.length === 0 ? (
                    <Text style={styles.emptyTxText}>
                      Belum ada transaksi di kategori ini bulan ini.
                    </Text>
                  ) : (
                    bucketTransactions.map((tx) => {
                      const cat = categoryMap.get(tx.categoryId);
                      const d = new Date(tx.dateISO);
                      const dateLabel = d.toLocaleDateString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                      });
                      const isUsage = Boolean(tx.isSavingsUsage);
                      return (
                        <View key={tx.id} style={styles.txRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.txNote} numberOfLines={1}>
                              {tx.note}
                            </Text>
                            <Text style={styles.txMeta}>
                              {cat?.label ?? 'Lainnya'} · {dateLabel}
                            </Text>
                          </View>
                          <Text
                            style={[
                              styles.txAmount,
                              {
                                color: isUsage
                                  ? THEME.error
                                  : selectedBucket === 'savings'
                                  ? THEME.success
                                  : THEME.text,
                              },
                            ]}
                          >
                            {isUsage ? '-' : ''}
                            {formatIDR(tx.amount)}
                          </Text>
                        </View>
                      );
                    })
                  )}
                </ScrollView>
              </>
            )}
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
  header: {
    marginBottom: 14,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: THEME.text,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.primary,
    marginTop: 2,
  },
  toggleWrap: {
    flexDirection: 'row',
    backgroundColor: THEME.surfaceMuted,
    padding: 4,
    borderRadius: 12,
    marginBottom: 14,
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
  card: {
    backgroundColor: THEME.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.secondary,
    marginBottom: 8,
  },
  limitRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    backgroundColor: THEME.background,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '700',
    color: THEME.text,
  },
  saveBtn: {
    backgroundColor: THEME.primary,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  pctRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  pctCol: {
    flex: 1,
  },
  pctLabel: {
    fontSize: 11,
    color: THEME.textMuted,
    marginBottom: 4,
  },
  pctInput: {
    backgroundColor: THEME.background,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    fontWeight: '700',
    color: THEME.text,
    textAlign: 'center',
  },
  bucketTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  bucketTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: THEME.text,
  },
  bucketDesc: {
    fontSize: 11,
    color: THEME.textMuted,
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginBottom: 8,
  },
  spentVal: {
    fontSize: 18,
    fontWeight: '800',
    color: THEME.text,
  },
  limitVal: {
    fontSize: 12,
    color: THEME.textMuted,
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
  bucketFoot: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  footText: {
    fontSize: 11,
    color: THEME.textMuted,
  },
  periodTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.text,
  },
  periodSub: {
    fontSize: 11,
    color: THEME.textMuted,
    marginTop: 2,
    marginBottom: 12,
  },
  durationRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  periodResultBox: {
    backgroundColor: '#E6F4F1',
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    gap: 6,
  },
  periodResultRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  periodResultLabel: {
    fontSize: 12,
    color: THEME.secondary,
  },
  periodResultVal: {
    fontSize: 14,
    fontWeight: '800',
    color: THEME.primary,
  },
  periodResultSub: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.text,
  },
  nabungQuickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#E6F4F1',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  nabungQuickText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.primary,
  },
  splitHint: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.secondary,
    marginBottom: 8,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: THEME.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: THEME.text,
  },
  modalSubtitle: {
    fontSize: 12,
    color: THEME.textMuted,
    marginTop: 2,
  },
  useSavingsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: THEME.error,
    paddingVertical: 10,
    borderRadius: 12,
    marginBottom: 12,
  },
  useSavingsBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  withdrawBox: {
    backgroundColor: THEME.surfaceMuted,
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
    gap: 8,
  },
  withdrawTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.text,
  },
  withdrawSyncNote: {
    fontSize: 11,
    color: THEME.primary,
    fontWeight: '600',
  },
  withdrawInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 10,
  },
  withdrawRp: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.textMuted,
    marginRight: 6,
  },
  withdrawInput: {
    flex: 1,
    paddingVertical: 8,
    fontSize: 15,
    fontWeight: '700',
    color: THEME.text,
  },
  withdrawReasonInput: {
    backgroundColor: THEME.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: THEME.text,
  },
  withdrawActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  withdrawCancelBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.surface,
    alignItems: 'center',
  },
  withdrawCancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.textMuted,
  },
  withdrawSaveBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: THEME.primary,
    alignItems: 'center',
  },
  withdrawSaveText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  txList: {
    maxHeight: 340,
  },
  emptyTxText: {
    textAlign: 'center',
    color: THEME.textMuted,
    fontSize: 13,
    paddingVertical: 24,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
    gap: 10,
  },
  txNote: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.text,
  },
  txMeta: {
    fontSize: 11,
    color: THEME.textMuted,
    marginTop: 2,
  },
  txAmount: {
    fontSize: 13,
    fontWeight: '800',
  },
});
