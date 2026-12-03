import { Feather } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Modal,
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
  ScalePressable,
} from '../../components/AnimatedViews';
import { AppHeader } from '../../components/AppHeader';
import { FeedbackModal, FeedbackState } from '../../components/FeedbackModal';
import { useFinance } from '../../store/FinanceContext';
import { THEME } from '../../theme/colors';
import { formatCompactIDR, formatIDR, simulateGoalMonths } from '../../utils/financeEngine';

const SIM_PRESETS = [500000, 1000000, 2000000, 4000000];

export default function TargetsScreen() {
  const { goals, addGoal, contributeGoal, analytics, budgetRule, updateBudgetRule } = useFinance();

  const [monthlySim, setMonthlySim] = useState(
    budgetRule.monthlySavingsTarget ??
      Math.max(500000, analytics.netCashflow > 0 ? analytics.netCashflow : 1000000)
  );
  const [modalVisible, setModalVisible] = useState(false);
  const [newGoalName, setNewGoalName] = useState('');
  const [newGoalTarget, setNewGoalTarget] = useState('');
  const [feedback, setFeedback] = useState<FeedbackState>({
    visible: false,
    type: 'success',
    title: '',
    message: '',
  });

  const primaryGoal = goals[0];
  const otherGoals = goals.slice(1);

  const formatTargetDate = (months: number | null) => {
    if (months === null) return 'Isi nominal setoran';
    if (months === 0) return 'Sudah Tercapai!';
    const d = new Date();
    d.setMonth(d.getMonth() + months);
    const label = d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    return `${label} (${months} bulan)`;
  };

  const handleAddGoal = () => {
    const target = parseInt(newGoalTarget.replace(/\D/g, ''), 10);
    if (!newGoalName.trim() || Number.isNaN(target) || target <= 0) {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Data Belum Lengkap',
        message: 'Isi nama target dan nominal target tabungan.',
      });
      return;
    }
    addGoal(newGoalName, target, 0);
    setNewGoalName('');
    setNewGoalTarget('');
    setModalVisible(false);
    setFeedback({
      visible: true,
      type: 'success',
      title: 'Target Ditambahkan',
      message: `Target "${newGoalName.trim()}" (${formatIDR(target)}) siap dipantau.`,
    });
  };

  const handleApplySavingsTarget = () => {
    updateBudgetRule({ monthlySavingsTarget: monthlySim });
    setFeedback({
      visible: true,
      type: 'success',
      title: 'Rencana Nabung Aktif',
      message: `${formatIDR(monthlySim)}/bln disisihkan. Batas Safe-to-Spend harian di Beranda otomatis menyesuaikan.`,
    });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <AppHeader
        title="Target & Cashflow"
        subtitle="Simulasi pencapaian tabungan"
      />
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Primary Goal Card */}
        {!primaryGoal ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Belum Ada Target Tabungan</Text>
            <Text style={styles.cardSub}>
              Buat target pertamamu (misal Dana Darurat atau Beli Gadget) untuk melihat simulasi pencapaiannya.
            </Text>
            <Pressable style={styles.modalSaveBtn} onPress={() => setModalVisible(true)}>
              <Text style={styles.modalSaveText}>+ Buat Target Pertama</Text>
            </Pressable>
          </View>
        ) : (() => {
          const sim = simulateGoalMonths(
            primaryGoal.targetAmount,
            primaryGoal.currentAmount,
            monthlySim
          );
          const pct = Math.min(
            100,
            Math.round((primaryGoal.currentAmount / primaryGoal.targetAmount) * 100)
          );
          return (
            <FadeSlideIn delay={0}>
              <View style={styles.heroGoalCard}>
                <View style={styles.goalTop}>
                  <Text style={styles.heroGoalTitle}>{primaryGoal.name}</Text>
                  <View style={styles.pctBadge}>
                    <Text style={styles.pctBadgeText}>{pct}% tercapai</Text>
                  </View>
                </View>

                <Text style={styles.heroGoalAmount}>{formatIDR(primaryGoal.currentAmount)}</Text>
                <Text style={styles.heroGoalTarget}>
                  Target {formatIDR(primaryGoal.targetAmount)} • Kurang{' '}
                  {formatCompactIDR(sim.remaining)} lagi
                </Text>

                <AnimatedProgressBar
                  percentage={pct}
                  color={THEME.onPrimaryContainer}
                  trackColor="rgba(255,255,255,0.2)"
                />

                <View style={styles.heroGoalFoot}>
                  <Text style={styles.heroEst}>
                    Estimasi: {sim.monthsNeeded !== null ? `${sim.monthsNeeded} bulan` : '-'}
                  </Text>
                  {sim.remaining > 0 && (
                    <ScalePressable
                      style={styles.quickDepositBtn}
                      onPress={() => contributeGoal(primaryGoal.id, 100000)}
                    >
                      <Text style={styles.quickDepositText}>+ Setor Rp100rb</Text>
                    </ScalePressable>
                  )}
                </View>
              </View>
            </FadeSlideIn>
          );
        })()}

        {/* Simulasi Tabungan Bulanan */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Simulasi Tabungan Bulanan</Text>
          <Text style={styles.cardSub}>
            Surplus cashflow bulan ini: {formatIDR(Math.max(0, analytics.netCashflow))}
          </Text>

          <Text style={styles.fieldLabel}>Setoran per bulan:</Text>
          <View style={styles.amountBox}>
            <Text style={styles.rpPrefix}>Rp</Text>
            <TextInput
              style={styles.amountInput}
              keyboardType="numeric"
              value={String(monthlySim)}
              onChangeText={(t) => setMonthlySim(parseInt(t.replace(/\D/g, ''), 10) || 0)}
            />
          </View>

          <View style={styles.presetRow}>
            {SIM_PRESETS.map((val) => {
              const active = monthlySim === val;
              return (
                <Pressable
                  key={val}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                  onPress={() => setMonthlySim(val)}
                >
                  <Text style={[styles.presetText, active && styles.presetTextActive]}>
                    {formatCompactIDR(val)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {primaryGoal && (
            <View style={styles.resultBox}>
              <View>
                <Text style={styles.resultLabel}>Target tercapai pada</Text>
                <Text style={styles.resultDate}>
                  {formatTargetDate(
                    simulateGoalMonths(
                      primaryGoal.targetAmount,
                      primaryGoal.currentAmount,
                      monthlySim
                    ).monthsNeeded
                  )}
                </Text>
              </View>
              <View style={styles.realistisBadge}>
                <Text style={styles.realistisText}>Realistis</Text>
              </View>
            </View>
          )}

          <ScalePressable
            style={[styles.modalSaveBtn, { marginTop: 12 }]}
            onPress={handleApplySavingsTarget}
          >
            <Text style={styles.modalSaveText}>
              Sisihkan ke Safe-to-Spend ({formatCompactIDR(monthlySim)}/bln)
            </Text>
          </ScalePressable>
        </View>

        {/* Target Lainnya */}
        {primaryGoal && (
          <View style={styles.card}>
            <View style={styles.otherHeaderRow}>
              <Text style={styles.cardTitle}>Target Lainnya</Text>
              <ScalePressable style={styles.addSmallBtn} onPress={() => setModalVisible(true)}>
                <Feather name="plus" size={14} color={THEME.primary} />
                <Text style={styles.addSmallText}>Tambah</Text>
              </ScalePressable>
            </View>

            {otherGoals.length === 0 ? (
              <Text style={styles.emptyOtherText}>Belum ada target tambahan.</Text>
            ) : (
              otherGoals.map((g) => {
                const pct = Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100));
                const sim = simulateGoalMonths(g.targetAmount, g.currentAmount, monthlySim);
                return (
                  <View key={g.id} style={styles.otherGoalItem}>
                    <View style={styles.goalTop}>
                      <Text style={styles.otherGoalName}>{g.name}</Text>
                      <Text style={styles.otherGoalPct}>{pct}%</Text>
                    </View>
                    <View style={styles.progressBg}>
                      <View
                        style={[
                          styles.progressFill,
                          { width: `${pct}%`, backgroundColor: THEME.primary },
                        ]}
                      />
                    </View>
                    <View style={styles.otherGoalFoot}>
                      <Text style={styles.otherGoalSub}>
                        {formatCompactIDR(g.currentAmount)} / {formatCompactIDR(g.targetAmount)}
                      </Text>
                      <Pressable onPress={() => contributeGoal(g.id, 100000)}>
                        <Text style={styles.depositLink}>
                          + Setor 100rb ({sim.monthsNeeded ? `${sim.monthsNeeded} bln` : '-'})
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {/* Modal Tambah Target */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.cardTitle}>Tambah Target Tabungan</Text>
              <Pressable onPress={() => setModalVisible(false)}>
                <Feather name="x" size={20} color={THEME.textMuted} />
              </Pressable>
            </View>
            <TextInput
              style={styles.modalInput}
              placeholder="Nama target (misal: Liburan Bali)"
              value={newGoalName}
              onChangeText={setNewGoalName}
            />
            <TextInput
              style={styles.modalInput}
              keyboardType="numeric"
              placeholder="Nominal target (Rp)"
              value={newGoalTarget}
              onChangeText={setNewGoalTarget}
            />
            <Pressable style={styles.modalSaveBtn} onPress={handleAddGoal}>
              <Text style={styles.modalSaveText}>Simpan Target</Text>
            </Pressable>
          </View>
        </View>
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
  addPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  addPillText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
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
    fontSize: 15,
    fontWeight: '700',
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
  heroProgressBg: {
    height: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 999,
    overflow: 'hidden',
  },
  heroProgressFill: {
    height: '100%',
    backgroundColor: THEME.onPrimaryContainer,
    borderRadius: 999,
  },
  heroGoalFoot: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  heroEst: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  quickDepositBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  quickDepositText: {
    color: THEME.primary,
    fontSize: 11,
    fontWeight: '800',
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
    marginBottom: 8,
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
  presetRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
  },
  presetChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: THEME.surfaceMuted,
    alignItems: 'center',
  },
  presetChipActive: {
    backgroundColor: THEME.primary,
  },
  presetText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.secondary,
  },
  presetTextActive: {
    color: '#FFFFFF',
  },
  resultBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#E6F4F1',
    padding: 12,
    borderRadius: 12,
  },
  resultLabel: {
    fontSize: 11,
    color: THEME.secondary,
  },
  resultDate: {
    fontSize: 15,
    fontWeight: '800',
    color: THEME.primary,
    marginTop: 2,
  },
  realistisBadge: {
    backgroundColor: THEME.successBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  realistisText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.successText,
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
  progressBg: {
    height: 7,
    backgroundColor: THEME.surfaceMuted,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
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
  },
  depositLink: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.primary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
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
});
