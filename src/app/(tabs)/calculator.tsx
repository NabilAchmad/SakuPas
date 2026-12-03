import { Feather } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFinance } from '../../store/FinanceContext';
import { BudgetBucket } from '../../types/finance';
import { formatCompactIDR, formatIDR, simulateGoalMonths } from '../../utils/financeEngine';

const STATUS_STYLE = {
  aman: { bg: '#ECFDF5', text: '#059669', bar: '#10B981', label: 'Aman' },
  waspada: { bg: '#FFFBEB', text: '#D97706', bar: '#F59E0B', label: 'Waspada' },
  overbudget: { bg: '#FEF2F2', text: '#DC2626', bar: '#EF4444', label: 'Overbudget' },
};

export default function CalculatorScreen() {
  const { budgetRule, updateBudgetRule, analytics, goals, addGoal, contributeGoal, wallets } =
    useFinance();

  const [limitInput, setLimitInput] = useState(String(budgetRule.monthlyBudgetLimit));
  const [monthlySavingSim, setMonthlySavingSim] = useState('500000');
  const [newGoalName, setNewGoalName] = useState('');
  const [newGoalTarget, setNewGoalTarget] = useState('');
  const [selectedWallet, setSelectedWallet] = useState(wallets[0]?.id ?? 'bank');

  const handleSaveLimit = () => {
    const parsed = parseInt(limitInput.replace(/\D/g, ''), 10);
    if (Number.isNaN(parsed) || parsed <= 0) {
      Alert.alert('Input Invalid', 'Masukkan nominal budget bulanan yang valid.');
      return;
    }
    updateBudgetRule({ monthlyBudgetLimit: parsed });
    Alert.alert('Tersimpan', `Batas budget bulanan diperbarui ke ${formatIDR(parsed)}.`);
  };

  const handleApplyPreset = (needs: number, wants: number, savings: number) => {
    updateBudgetRule({ needsPct: needs, wantsPct: wants, savingsPct: savings });
  };

  const handleAddGoal = () => {
    const target = parseInt(newGoalTarget.replace(/\D/g, ''), 10);
    if (!newGoalName.trim() || Number.isNaN(target) || target <= 0) {
      Alert.alert('Data Belum Lengkap', 'Isi nama target dan nominal target tabungan.');
      return;
    }
    addGoal(newGoalName, target, 0);
    setNewGoalName('');
    setNewGoalTarget('');
  };

  const simAmount = parseInt(monthlySavingSim.replace(/\D/g, ''), 10) || 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Kalkulasi Keuangan</Text>
        <Text style={styles.subtitle}>Atur batas budget, alokasi pos, & simulasi target</Text>

        {/* Budget Limit Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Batas Budget Bulanan</Text>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={limitInput}
              onChangeText={setLimitInput}
              placeholder="3500000"
            />
            <Pressable style={styles.primaryBtn} onPress={handleSaveLimit}>
              <Text style={styles.primaryBtnText}>Simpan</Text>
            </Pressable>
          </View>

          <View style={styles.safeSummary}>
            <View>
              <Text style={styles.metaLabel}>Sisa Budget Bulan Ini</Text>
              <Text
                style={[
                  styles.metaValue,
                  { color: analytics.remainingBudget < 0 ? '#DC2626' : '#0F766E' },
                ]}
              >
                {formatIDR(analytics.remainingBudget)}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.metaLabel}>Aman Jajan / Hari</Text>
              <Text style={styles.metaValue}>{formatIDR(analytics.safeToSpendToday)}</Text>
            </View>
          </View>
        </View>

        {/* Allocation 50/30/20 Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>
              Alokasi Pos ({budgetRule.needsPct}/{budgetRule.wantsPct}/{budgetRule.savingsPct})
            </Text>
            <View style={styles.presetRow}>
              <Pressable
                style={[
                  styles.presetChip,
                  budgetRule.needsPct === 50 && styles.presetChipActive,
                ]}
                onPress={() => handleApplyPreset(50, 30, 20)}
              >
                <Text
                  style={[
                    styles.presetText,
                    budgetRule.needsPct === 50 && styles.presetTextActive,
                  ]}
                >
                  50/30/20
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.presetChip,
                  budgetRule.needsPct === 60 && styles.presetChipActive,
                ]}
                onPress={() => handleApplyPreset(60, 20, 20)}
              >
                <Text
                  style={[
                    styles.presetText,
                    budgetRule.needsPct === 60 && styles.presetTextActive,
                  ]}
                >
                  60/20/20
                </Text>
              </Pressable>
            </View>
          </View>

          {(['needs', 'wants', 'savings'] as BudgetBucket[]).map((bucket) => {
            const info = analytics.bucketStatus[bucket];
            const st = STATUS_STYLE[info.status];
            const pctFill = Math.min(100, Math.round(info.ratio * 100));
            return (
              <View key={bucket} style={styles.bucketItem}>
                <View style={styles.bucketTop}>
                  <Text style={styles.bucketLabel}>{info.label}</Text>
                  <View style={[styles.badge, { backgroundColor: st.bg }]}>
                    <Text style={[styles.badgeText, { color: st.text }]}>{st.label}</Text>
                  </View>
                </View>
                <View style={styles.progressBg}>
                  <View
                    style={[styles.progressFill, { width: `${pctFill}%`, backgroundColor: st.bar }]}
                  />
                </View>
                <View style={styles.bucketFoot}>
                  <Text style={styles.bucketSub}>Terpakai: {formatIDR(info.spent)}</Text>
                  <Text style={styles.bucketSub}>Batas: {formatIDR(info.limit)}</Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* Simulasi Target Tabungan */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Simulasi Target Tabungan</Text>
          <Text style={styles.metaLabel}>Kemampuan nabung per bulan (Rp):</Text>
          <TextInput
            style={[styles.input, { marginTop: 6, marginBottom: 12 }]}
            keyboardType="numeric"
            value={monthlySavingSim}
            onChangeText={setMonthlySavingSim}
            placeholder="500000"
          />

          <Text style={styles.metaLabel}>Sumber dompet kalau setor cepat (+Rp 100rb):</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 8 }}>
            {wallets.map((w) => {
              const active = selectedWallet === w.id;
              return (
                <Pressable
                  key={w.id}
                  style={[
                    styles.walletPill,
                    active && { backgroundColor: w.color, borderColor: w.color },
                  ]}
                  onPress={() => setSelectedWallet(w.id)}
                >
                  <Text style={[styles.walletPillText, active && { color: '#FFFFFF' }]}>
                    {w.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {goals.map((g) => {
            const sim = simulateGoalMonths(g.targetAmount, g.currentAmount, simAmount);
            const pct = Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100));
            return (
              <View key={g.id} style={styles.goalCard}>
                <View style={styles.goalTop}>
                  <Text style={styles.goalName}>{g.name}</Text>
                  <Text style={styles.goalPct}>{pct}%</Text>
                </View>
                <View style={styles.progressBg}>
                  <View
                    style={[styles.progressFill, { width: `${pct}%`, backgroundColor: '#0F766E' }]}
                  />
                </View>
                <View style={styles.goalFoot}>
                  <Text style={styles.bucketSub}>
                    {formatCompactIDR(g.currentAmount)} / {formatCompactIDR(g.targetAmount)}
                  </Text>
                  <Text style={styles.simText}>
                    {sim.monthsNeeded === 0
                      ? 'Tercapai!'
                      : sim.monthsNeeded === null
                      ? 'Isi nominal nabung'
                      : `≈ ${sim.monthsNeeded} bulan lagi`}
                  </Text>
                </View>
                {sim.remaining > 0 && (
                  <Pressable
                    style={styles.depositBtn}
                    onPress={() => contributeGoal(g.id, 100000, selectedWallet)}
                  >
                    <Feather name="plus" size={14} color="#0F766E" />
                    <Text style={styles.depositBtnText}>Setor Cepat Rp 100.000</Text>
                  </Pressable>
                )}
              </View>
            );
          })}

          {/* Add new goal */}
          <Text style={[styles.cardTitle, { marginTop: 10, fontSize: 14 }]}>Tambah Target Baru</Text>
          <TextInput
            style={[styles.input, { marginTop: 6, marginBottom: 8 }]}
            placeholder="Nama target (misal: Liburan Bali)"
            value={newGoalName}
            onChangeText={setNewGoalName}
          />
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              placeholder="Target nominal (Rp)"
              value={newGoalTarget}
              onChangeText={setNewGoalTarget}
            />
            <Pressable style={styles.primaryBtn} onPress={handleAddGoal}>
              <Text style={styles.primaryBtnText}>Tambah</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  container: {
    padding: 16,
    paddingBottom: 32,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    marginBottom: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  primaryBtn: {
    backgroundColor: '#0F766E',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 10,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  safeSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  metaLabel: {
    fontSize: 11,
    color: '#64748B',
  },
  metaValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 6,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  presetChipActive: {
    backgroundColor: '#CCFBF1',
  },
  presetText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  presetTextActive: {
    color: '#0F766E',
  },
  bucketItem: {
    marginBottom: 14,
  },
  bucketTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  bucketLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  progressBg: {
    height: 8,
    backgroundColor: '#F1F5F9',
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
    marginTop: 4,
  },
  bucketSub: {
    fontSize: 11,
    color: '#64748B',
  },
  walletPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    marginRight: 8,
  },
  walletPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  goalCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  goalTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  goalName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  goalPct: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F766E',
  },
  goalFoot: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  simText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F766E',
  },
  depositBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#CCFBF1',
  },
  depositBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F766E',
  },
});
