import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader } from '../../components/AppHeader';
import { useFinance } from '../../store/FinanceContext';
import { THEME } from '../../theme/colors';
import { formatCompactIDR, formatIDR } from '../../utils/financeEngine';

export default function DashboardScreen() {
  const { wallets, transactions, categories, analytics } = useFinance();
  const [hideBalances, setHideBalances] = useState(false);

  const mask = (formatted: string) => (hideBalances ? 'Rp ••••••' : formatted);

  const currentMonthLabel = new Date().toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });

  const dailyLimit = Math.max(1, analytics.safeToSpendToday + analytics.spentToday);
  const dailyRemainPct = Math.max(
    0,
    Math.min(100, Math.round((analytics.safeToSpendToday / dailyLimit) * 100))
  );
  const isSafe = analytics.safeToSpendToday > 0;

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const walletMap = new Map(wallets.map((w) => [w.id, w]));
  const recentTx = transactions.slice(0, 4);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Sticky Top Header */}
      <AppHeader
        title="SakuPas"
        subtitle={currentMonthLabel}
        rightSlot={
          <>
            <Pressable
              style={styles.iconCircle}
              onPress={() => setHideBalances((v) => !v)}
              hitSlop={8}
            >
              <Feather name={hideBalances ? 'eye-off' : 'eye'} size={18} color={THEME.text} />
            </Pressable>
            <Pressable
              style={styles.iconCircle}
              onPress={() => router.push('/(tabs)/history')}
              hitSlop={8}
            >
              <Feather name="list" size={18} color={THEME.text} />
            </Pressable>
          </>
        }
      />

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>

        {/* Hero Card: Total Saldo Gabungan */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <Text style={styles.heroLabel}>Total Saldo Gabungan</Text>
            <View style={styles.walletCountPill}>
              <Text style={styles.walletCountText}>{wallets.length} Dompet</Text>
            </View>
          </View>
          <Text style={styles.heroBalance}>{mask(formatIDR(analytics.totalBalance))}</Text>

          <View style={styles.heroActions}>
            <Pressable
              style={styles.heroActionBtn}
              onPress={() => router.push('/(tabs)/wallets')}
            >
              <Feather name="repeat" size={15} color="#FFFFFF" />
              <Text style={styles.heroActionText}>Transfer</Text>
            </Pressable>
            <Pressable
              style={[styles.heroActionBtn, styles.heroActionSecondary]}
              onPress={() => router.push({ pathname: '/(tabs)/input', params: { openOcr: '1' } })}
            >
              <Feather name="camera" size={15} color={THEME.onPrimaryContainer} />
              <Text style={[styles.heroActionText, { color: THEME.onPrimaryContainer }]}>
                Scan Struk
              </Text>
            </Pressable>
          </View>
        </View>

        {/* 4 Dompet Grid */}
        <View style={styles.walletGrid}>
          {wallets.map((w) => (
            <Pressable
              key={w.id}
              style={styles.walletCard}
              onPress={() => router.push({ pathname: '/(tabs)/history', params: { walletId: w.id } })}
            >
              <View style={styles.walletTop}>
                <Text style={styles.walletName} numberOfLines={1}>
                  {w.name}
                </Text>
                <View style={[styles.walletIconWrap, { backgroundColor: w.accentColor }]}>
                  <Feather name={w.icon as keyof typeof Feather.glyphMap} size={14} color={w.color} />
                </View>
              </View>
              <Text style={styles.walletBalance}>{mask(formatIDR(w.balance))}</Text>
            </Pressable>
          ))}
        </View>

        {/* Safe-to-Spend Hari Ini */}
        <View style={styles.card}>
          <View style={styles.cardTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Safe-to-Spend Hari Ini</Text>
              <Text style={styles.cardSub}>
                Sisa budget {formatCompactIDR(analytics.remainingBudget)} ÷ {analytics.remainingDaysInMonth} hari
              </Text>
            </View>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: isSafe ? THEME.successBg : THEME.errorBg },
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  { color: isSafe ? THEME.successText : THEME.errorText },
                ]}
              >
                {isSafe ? 'Aman' : 'Over'}
              </Text>
            </View>
          </View>

          <Text style={styles.safeAmount}>{mask(formatIDR(analytics.safeToSpendToday))}</Text>

          <View style={styles.progressBg}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${dailyRemainPct}%`,
                  backgroundColor: isSafe ? THEME.success : THEME.error,
                },
              ]}
            />
          </View>

          <View style={styles.safeFooter}>
            <Text style={styles.safeFootText}>
              Terpakai hari ini: {mask(formatCompactIDR(analytics.spentToday))}
            </Text>
            <Text style={styles.safeFootPct}>{dailyRemainPct}% tersisa</Text>
          </View>
        </View>

        {/* Pemasukan vs Pengeluaran */}
        <View style={styles.card}>
          <View style={styles.cardTopRow}>
            <Text style={styles.cardTitle}>Pemasukan vs Pengeluaran</Text>
            <Text style={styles.cardSub}>Bulan ini</Text>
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

          <View style={styles.infoNote}>
            <Feather name="info" size={13} color={THEME.secondary} />
            <Text style={styles.infoNoteText}>
              Top-up & transfer antar dompet otomatis dikecualikan dari pengeluaran.
            </Text>
          </View>
        </View>

        {/* Top-3 Kategori Boros */}
        <View style={styles.card}>
          <View style={styles.cardTopRow}>
            <Text style={styles.cardTitle}>Top-3 Kategori Boros</Text>
            <Pressable onPress={() => router.push('/(tabs)/budget')}>
              <Text style={styles.linkText}>Lihat Budget</Text>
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
                <View style={styles.progressBg}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${Math.min(100, item.pct)}%`, backgroundColor: item.color },
                    ]}
                  />
                </View>
              </View>
            ))
          )}
        </View>

        {/* Transaksi Terbaru */}
        <View style={styles.card}>
          <View style={styles.cardTopRow}>
            <Text style={styles.cardTitle}>Aktivitas Terbaru</Text>
            <Pressable onPress={() => router.push('/(tabs)/history')}>
              <Text style={styles.linkText}>Semua</Text>
            </Pressable>
          </View>
          {recentTx.map((tx, idx) => {
            const cat = categoryMap.get(tx.categoryId);
            const wallet = walletMap.get(tx.walletId);
            const toWallet = tx.toWalletId ? walletMap.get(tx.toWalletId) : undefined;
            const isIncome = tx.type === 'income';
            const isTransfer = tx.type === 'transfer';
            return (
              <View
                key={tx.id}
                style={[styles.txRow, idx < recentTx.length - 1 && styles.txDivider]}
              >
                <View
                  style={[
                    styles.txIcon,
                    {
                      backgroundColor: isTransfer
                        ? '#EFF6FF'
                        : isIncome
                        ? THEME.successBg
                        : '#FEF2F2',
                    },
                  ]}
                >
                  <Feather
                    name={(cat?.icon ?? 'circle') as keyof typeof Feather.glyphMap}
                    size={15}
                    color={isTransfer ? '#2563EB' : isIncome ? THEME.success : THEME.error}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.txNote} numberOfLines={1}>
                    {tx.note}
                  </Text>
                  <Text style={styles.txMeta}>
                    {isTransfer && toWallet
                      ? `${wallet?.name ?? ''} → ${toWallet.name}`
                      : `${wallet?.name ?? ''} · ${cat?.label ?? ''}`}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.txAmount,
                    {
                      color: isTransfer ? '#2563EB' : isIncome ? THEME.success : THEME.text,
                    },
                  ]}
                >
                  {isIncome ? '+' : isTransfer ? '⇄ ' : '-'}
                  {mask(formatIDR(tx.amount))}
                </Text>
              </View>
            );
          })}
        </View>
      </ScrollView>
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  brandName: {
    fontSize: 24,
    fontWeight: '800',
    color: THEME.primary,
    letterSpacing: -0.5,
  },
  monthLabel: {
    fontSize: 12,
    color: THEME.textMuted,
    textTransform: 'capitalize',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: THEME.surface,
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
  walletCountPill: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  walletCountText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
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
  walletGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  walletCard: {
    width: '48.4%',
    backgroundColor: THEME.surface,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  walletTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  walletName: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.textMuted,
    flex: 1,
  },
  walletIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletBalance: {
    fontSize: 15,
    fontWeight: '800',
    color: THEME.text,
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
    marginBottom: 10,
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
  infoNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.surfaceMuted,
    padding: 10,
    borderRadius: 10,
  },
  infoNoteText: {
    fontSize: 11,
    color: THEME.secondary,
    flex: 1,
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
});
