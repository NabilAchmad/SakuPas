import { Feather } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader } from '../../components/AppHeader';
import { useFinance } from '../../store/FinanceContext';
import { THEME } from '../../theme/colors';
import { formatIDR } from '../../utils/financeEngine';

export default function HistoryScreen() {
  const { transactions, categories, deleteTransaction, clearAllData } = useFinance();
  const [filterType, setFilterType] = useState<'all' | 'expense' | 'income'>('all');

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const filtered = useMemo(() => {
    if (filterType === 'all') return transactions;
    return transactions.filter((t) => t.type === filterType);
  }, [transactions, filterType]);

  const confirmDelete = (id: string, note: string) => {
    Alert.alert('Hapus Transaksi?', `Transaksi "${note}" akan dihapus dan total saldo dikoreksi.`, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => deleteTransaction(id) },
    ]);
  };

  const confirmReset = () => {
    Alert.alert('Hapus Semua Data?', 'Total saldo, riwayat transaksi, dan target akan dikosongkan ke Rp 0.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus Semua', style: 'destructive', onPress: clearAllData },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <AppHeader
        title="Riwayat Transaksi"
        subtitle={`${filtered.length} transaksi tercatat`}
        rightSlot={
          <Pressable style={styles.resetBtn} onPress={confirmReset}>
            <Feather name="trash-2" size={14} color={THEME.error} />
            <Text style={[styles.resetText, { color: THEME.error }]}>Kosongkan</Text>
          </Pressable>
        }
      />

      {/* Type Filter */}
      <View style={styles.filterRow}>
        {(['all', 'expense', 'income'] as const).map((t) => {
          const active = filterType === t;
          const label = t === 'all' ? 'Semua' : t === 'expense' ? 'Pengeluaran' : 'Pemasukan';
          return (
            <Pressable
              key={t}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setFilterType(t)}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Feather name="inbox" size={32} color="#CBD5E1" />
            <Text style={styles.emptyText}>Belum ada transaksi tercatat.</Text>
          </View>
        }
        renderItem={({ item }) => {
          const cat = categoryMap.get(item.categoryId);
          const isIncome = item.type === 'income';
          const dateLabel = new Date(item.dateISO).toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'short',
          });

          return (
            <Pressable
              style={styles.txCard}
              onLongPress={() => confirmDelete(item.id, item.note)}
            >
              <View
                style={[
                  styles.txIcon,
                  { backgroundColor: isIncome ? THEME.successBg : '#FEF2F2' },
                ]}
              >
                <Feather
                  name={(cat?.icon ?? 'circle') as keyof typeof Feather.glyphMap}
                  size={18}
                  color={isIncome ? THEME.success : THEME.error}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.txNote} numberOfLines={1}>
                  {item.note}
                </Text>
                <Text style={styles.txMeta}>
                  {dateLabel} · {item.ewalletLabel ? `${item.ewalletLabel} · ` : ''}
                  {cat?.label ?? ''}
                  {item.source === 'ocr' ? ' · Scan Struk' : ''}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text
                  style={[
                    styles.txAmount,
                    { color: isIncome ? THEME.success : THEME.text },
                  ]}
                >
                  {isIncome ? '+' : '-'}
                  {formatIDR(item.amount)}
                </Text>
                <Pressable onPress={() => confirmDelete(item.id, item.note)} hitSlop={8}>
                  <Feather name="trash-2" size={13} color="#94A3B8" />
                </Pressable>
              </View>
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  resetText: {
    fontSize: 11,
    fontWeight: '600',
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  filterChipActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.text,
  },
  filterTextActive: {
    color: '#FFFFFF',
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    gap: 10,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 48,
    gap: 10,
  },
  emptyText: {
    color: THEME.textMuted,
    fontSize: 13,
  },
  txCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: THEME.surface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  txIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txNote: {
    fontSize: 14,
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
