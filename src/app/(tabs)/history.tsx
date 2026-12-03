import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader } from '../../components/AppHeader';
import { useFinance } from '../../store/FinanceContext';
import { formatIDR } from '../../utils/financeEngine';

export default function HistoryScreen() {
  const { walletId: paramWalletId } = useLocalSearchParams<{ walletId?: string }>();
  const { wallets, transactions, categories, deleteTransaction, resetDemoData } = useFinance();

  const [selectedWallet, setSelectedWallet] = useState<string>('all');

  useEffect(() => {
    if (paramWalletId) {
      setSelectedWallet(paramWalletId);
    }
  }, [paramWalletId]);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.id, w])), [wallets]);

  const filtered = useMemo(() => {
    if (selectedWallet === 'all') return transactions;
    return transactions.filter(
      (t) => t.walletId === selectedWallet || t.toWalletId === selectedWallet
    );
  }, [transactions, selectedWallet]);

  const confirmDelete = (id: string, note: string) => {
    Alert.alert('Hapus Transaksi?', `Transaksi "${note}" akan dihapus dan saldo dompet dikembalikan.`, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => deleteTransaction(id) },
    ]);
  };

  const confirmReset = () => {
    Alert.alert('Reset Data Demo?', 'Semua saldo & transaksi akan dikembalikan ke data awal.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: resetDemoData },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <AppHeader
        title="Riwayat Transaksi"
        subtitle={`${filtered.length} transaksi tercatat`}
        rightSlot={
          <Pressable style={styles.resetBtn} onPress={confirmReset}>
            <Feather name="refresh-cw" size={14} color="#64748B" />
            <Text style={styles.resetText}>Reset Demo</Text>
          </Pressable>
        }
      />

      {/* Wallet Filter */}
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <Pressable
            style={[styles.filterChip, selectedWallet === 'all' && styles.filterChipActive]}
            onPress={() => setSelectedWallet('all')}
          >
            <Text style={[styles.filterText, selectedWallet === 'all' && styles.filterTextActive]}>
              Semua Dompet
            </Text>
          </Pressable>
          {wallets.map((w) => {
            const active = selectedWallet === w.id;
            return (
              <Pressable
                key={w.id}
                style={[
                  styles.filterChip,
                  active && { backgroundColor: w.color, borderColor: w.color },
                ]}
                onPress={() => setSelectedWallet(w.id)}
              >
                <Text style={[styles.filterText, active && { color: '#FFFFFF' }]}>{w.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Feather name="inbox" size={32} color="#CBD5E1" />
            <Text style={styles.emptyText}>Belum ada transaksi untuk filter ini.</Text>
          </View>
        }
        renderItem={({ item }) => {
          const cat = categoryMap.get(item.categoryId);
          const wallet = walletMap.get(item.walletId);
          const toWallet = item.toWalletId ? walletMap.get(item.toWalletId) : undefined;
          const isIncome = item.type === 'income';
          const isTransfer = item.type === 'transfer';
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
                  {
                    backgroundColor: isTransfer ? '#EFF6FF' : isIncome ? '#ECFDF5' : '#FEF2F2',
                  },
                ]}
              >
                <Feather
                  name={(cat?.icon ?? 'circle') as keyof typeof Feather.glyphMap}
                  size={18}
                  color={isTransfer ? '#2563EB' : isIncome ? '#059669' : '#DC2626'}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.txNote} numberOfLines={1}>
                  {item.note}
                </Text>
                <Text style={styles.txMeta}>
                  {dateLabel} ·{' '}
                  {isTransfer && toWallet
                    ? `${wallet?.name ?? ''} → ${toWallet.name}`
                    : `${wallet?.name ?? ''} · ${cat?.label ?? ''}`}
                  {item.source === 'ocr' ? ' · Scan Struk' : ''}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text
                  style={[
                    styles.txAmount,
                    { color: isTransfer ? '#2563EB' : isIncome ? '#059669' : '#0F172A' },
                  ]}
                >
                  {isIncome ? '+' : isTransfer ? '⇄ ' : '-'}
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
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 10,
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
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  resetText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  filterRow: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  filterChipActive: {
    backgroundColor: '#0F766E',
    borderColor: '#0F766E',
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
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
    color: '#94A3B8',
    fontSize: 13,
  },
  txCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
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
    color: '#0F172A',
  },
  txMeta: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  txAmount: {
    fontSize: 13,
    fontWeight: '800',
  },
});
