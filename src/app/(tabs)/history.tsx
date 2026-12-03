import { Feather } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScalePressable } from '../../components/AnimatedViews';
import { AppHeader } from '../../components/AppHeader';
import { FeedbackModal, FeedbackState } from '../../components/FeedbackModal';
import { useFinance } from '../../store/FinanceContext';
import { THEME } from '../../theme/colors';
import { Transaction } from '../../types/finance';
import { formatIDR } from '../../utils/financeEngine';

export default function HistoryScreen() {
  const { transactions, categories, deleteTransaction, clearAllData } = useFinance();
  const [filterType, setFilterType] = useState<'all' | 'expense' | 'income'>('all');

  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [feedback, setFeedback] = useState<FeedbackState>({
    visible: false,
    type: 'info',
    title: '',
    message: '',
  });

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const filtered = useMemo(() => {
    if (filterType === 'all') return transactions;
    return transactions.filter((t) => t.type === filterType);
  }, [transactions, filterType]);

  const handleConfirmDelete = () => {
    if (!deletingTx) return;
    if (!deleteReason.trim()) {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Alasan Wajib Diisi',
        message: 'Masukkan alasan kenapa catatan transaksi ini dihapus.',
      });
      return;
    }
    deleteTransaction(deletingTx.id);
    setDeletingTx(null);
    setDeleteReason('');
    setFeedback({
      visible: true,
      type: 'success',
      title: 'Transaksi Dihapus',
      message: 'Catatan transaksi dihapus dan total saldo telah disesuaikan.',
    });
  };

  const confirmReset = () => {
    Alert.alert(
      'Hapus Semua Data?',
      'Total saldo, riwayat transaksi, dan target akan dikosongkan ke Rp 0.',
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Hapus Semua', style: 'destructive', onPress: clearAllData },
      ]
    );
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
              onLongPress={() => {
                setDeletingTx(item);
                setDeleteReason('');
              }}
            >
              <View
                style={[
                  styles.txIcon,
                  {
                    backgroundColor: item.isSavingsUsage
                      ? THEME.warningBg
                      : isIncome
                      ? THEME.successBg
                      : '#FEF2F2',
                  },
                ]}
              >
                <Feather
                  name={(cat?.icon ?? 'circle') as keyof typeof Feather.glyphMap}
                  size={18}
                  color={
                    item.isSavingsUsage
                      ? THEME.warning
                      : isIncome
                      ? THEME.success
                      : THEME.error
                  }
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.txNote} numberOfLines={2}>
                  {item.note}
                </Text>
                <Text style={styles.txMeta}>
                  {dateLabel} · {item.ewalletLabel ? `${item.ewalletLabel} · ` : ''}
                  {item.isSavingsUsage ? 'Dari Tabungan' : cat?.label ?? ''}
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
                <Pressable
                  onPress={() => {
                    setDeletingTx(item);
                    setDeleteReason('');
                  }}
                  hitSlop={8}
                >
                  <Feather name="trash-2" size={14} color="#94A3B8" />
                </Pressable>
              </View>
            </Pressable>
          );
        }}
      />

      {/* Modal Hapus Transaksi dengan Alasan (alasan tidak disimpan ke riwayat) */}
      <Modal visible={deletingTx !== null} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Hapus Catatan Transaksi</Text>
              <Pressable onPress={() => setDeletingTx(null)}>
                <Feather name="x" size={20} color={THEME.textMuted} />
              </Pressable>
            </View>
            {deletingTx && (
              <Text style={styles.modalSub}>
                Menghapus "{deletingTx.note}" ({formatIDR(deletingTx.amount)}).
              </Text>
            )}
            <TextInput
              style={styles.reasonInput}
              placeholder="Alasan dihapus (misal: Salah nominal / duplikat)"
              placeholderTextColor="#94A3B8"
              value={deleteReason}
              onChangeText={setDeleteReason}
              autoFocus
            />
            <ScalePressable style={styles.deleteConfirmBtn} onPress={handleConfirmDelete}>
              <Text style={styles.deleteConfirmText}>Hapus Transaksi</Text>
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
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
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.text,
  },
  modalSub: {
    fontSize: 12,
    color: THEME.textMuted,
  },
  reasonInput: {
    backgroundColor: THEME.background,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: THEME.text,
  },
  deleteConfirmBtn: {
    backgroundColor: THEME.error,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  deleteConfirmText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
});
