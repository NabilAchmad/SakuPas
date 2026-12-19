import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScalePressable } from '../components/AnimatedViews';
import { AppHeader } from '../components/AppHeader';
import { FeedbackModal, FeedbackState } from '../components/FeedbackModal';
import { useFinance } from '../store/FinanceContext';
import { THEME } from '../theme/colors';
import { Transaction, TransactionType } from '../types/finance';
import { formatIDR, formatNumberInput, parseNumberInput } from '../utils/financeEngine';

export default function AllActivityScreen() {
  const {
    transactions,
    categories,
    editTransaction,
    deleteTransaction,
    exportBackupJson,
    importBackupJson,
    clearAllData,
  } = useFinance();
  const [filterType, setFilterType] = useState<'all' | 'expense' | 'income'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');

  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editType, setEditType] = useState<TransactionType>('expense');
  const [editAmount, setEditAmount] = useState('');
  const [editCategoryId, setEditCategoryId] = useState('');
  const [editNote, setEditNote] = useState('');

  const [backupModalVisible, setBackupModalVisible] = useState(false);
  const [restoreText, setRestoreText] = useState('');

  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [feedback, setFeedback] = useState<FeedbackState>({
    visible: false,
    type: 'info',
    title: '',
    message: '',
  });

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const monthOptions = useMemo(() => {
    const keys = new Set<string>();
    for (const tx of transactions) {
      const d = new Date(tx.dateISO);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      keys.add(ym);
    }
    return Array.from(keys).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((t) => {
      if (filterType !== 'all' && t.type !== filterType) return false;
      if (selectedMonth !== 'all') {
        const d = new Date(t.dateISO);
        const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        if (ym !== selectedMonth) return false;
      }
      if (q) {
        const catLabel = categoryMap.get(t.categoryId)?.label ?? '';
        const haystack = `${t.note} ${catLabel} ${t.ewalletLabel ?? ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, filterType, selectedMonth, searchQuery, categoryMap]);

  const openEditModal = (tx: Transaction) => {
    setEditingTx(tx);
    setEditType(tx.type);
    setEditAmount(formatNumberInput(String(tx.amount)));
    setEditCategoryId(tx.categoryId);
    setEditNote(tx.note);
  };

  const handleSaveEdit = () => {
    if (!editingTx) return;
    const amt = parseNumberInput(editAmount);
    if (amt <= 0) {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Nominal Kosong',
        message: 'Masukkan nominal yang valid.',
      });
      return;
    }
    editTransaction(editingTx.id, {
      type: editType,
      amount: amt,
      categoryId: editCategoryId,
      note: editNote,
    });
    setEditingTx(null);
    setFeedback({
      visible: true,
      type: 'success',
      title: 'Aktivitas Diperbarui',
      message: 'Catatan dan total saldo telah disesuaikan.',
    });
  };

  const handleShareBackup = async () => {
    try {
      const json = exportBackupJson();
      await Share.share({
        title: 'Backup Data SakuPas',
        message: json,
      });
    } catch {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Gagal Membagikan',
        message: 'Tidak dapat membuka dialog bagikan di perangkat ini.',
      });
    }
  };

  const handleRestoreBackup = () => {
    if (!restoreText.trim()) {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Data Kosong',
        message: 'Tempel teks JSON backup terlebih dahulu.',
      });
      return;
    }
    const res = importBackupJson(restoreText);
    if (res.ok) {
      setRestoreText('');
      setBackupModalVisible(false);
    }
    setFeedback({
      visible: true,
      type: res.ok ? 'success' : 'error',
      title: res.ok ? 'Data Dipulihkan' : 'Gagal Restore',
      message: res.message,
    });
  };

  const handleConfirmDelete = () => {
    if (!deletingTx) return;
    if (!deleteReason.trim()) {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Alasan Wajib Diisi',
        message: 'Masukkan alasan kenapa ingin menghapus aktivitas ini.',
      });
      return;
    }
    deleteTransaction(deletingTx.id);
    setDeletingTx(null);
    setDeleteReason('');
    setFeedback({
      visible: true,
      type: 'success',
      title: 'Aktivitas Dihapus',
      message: 'Catatan aktivitas dihapus dan total saldo telah disesuaikan.',
    });
  };

  const confirmReset = () => {
    Alert.alert(
      'Hapus Semua Data?',
      'Total saldo, riwayat aktivitas, dan target akan dikosongkan ke Rp 0.',
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Hapus Semua', style: 'destructive', onPress: clearAllData },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <AppHeader
        title="Semua Aktivitas"
        subtitle={`${filtered.length} aktivitas tercatat`}
        rightSlot={
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Pressable style={styles.resetBtn} onPress={() => setBackupModalVisible(true)}>
              <Feather name="download" size={13} color={THEME.primary} />
              <Text style={[styles.resetText, { color: THEME.primary }]}>Backup</Text>
            </Pressable>
            <Pressable style={styles.resetBtn} onPress={confirmReset}>
              <Feather name="trash" size={13} color={THEME.error} />
              <Text style={[styles.resetText, { color: THEME.error }]}>Reset</Text>
            </Pressable>
            <Pressable style={styles.backBtn} onPress={() => router.back()} hitSlop={8}>
              <Feather name="arrow-left" size={16} color={THEME.text} />
            </Pressable>
          </View>
        }
      />

      {/* Search Bar */}
      <View style={styles.searchWrap}>
        <Feather name="search" size={15} color={THEME.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Cari catatan, kategori, atau e-wallet..."
          placeholderTextColor="#94A3B8"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
            <Feather name="x-circle" size={15} color={THEME.textMuted} />
          </Pressable>
        )}
      </View>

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

      {/* Month Filter */}
      {monthOptions.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.monthRow}
          style={{ flexGrow: 0 }}
        >
          <Pressable
            style={[styles.monthChip, selectedMonth === 'all' && styles.monthChipActive]}
            onPress={() => setSelectedMonth('all')}
          >
            <Text style={[styles.monthText, selectedMonth === 'all' && styles.monthTextActive]}>
              Semua Bulan
            </Text>
          </Pressable>
          {monthOptions.map((ym) => {
            const [y, m] = ym.split('-').map(Number);
            const label = new Date(y, m - 1, 1).toLocaleDateString('id-ID', {
              month: 'short',
              year: 'numeric',
            });
            const active = selectedMonth === ym;
            return (
              <Pressable
                key={ym}
                style={[styles.monthChip, active && styles.monthChipActive]}
                onPress={() => setSelectedMonth(ym)}
              >
                <Text style={[styles.monthText, active && styles.monthTextActive]}>{label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Feather name="inbox" size={32} color="#CBD5E1" />
            <Text style={styles.emptyText}>Belum ada aktivitas tercatat.</Text>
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
            <View style={styles.txCard}>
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
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <Text
                  style={[
                    styles.txAmount,
                    { color: isIncome ? THEME.success : THEME.text },
                  ]}
                >
                  {isIncome ? '+' : '-'}
                  {formatIDR(item.amount)}
                </Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {!item.isSavingsUsage && (
                    <ScalePressable
                      style={styles.editPillBtn}
                      onPress={() => openEditModal(item)}
                    >
                      <Feather name="edit-2" size={11} color={THEME.primary} />
                      <Text style={styles.editPillText}>Edit</Text>
                    </ScalePressable>
                  )}
                  <ScalePressable
                    style={styles.deletePillBtn}
                    onPress={() => {
                      setDeletingTx(item);
                      setDeleteReason('');
                    }}
                  >
                    <Feather name="trash-2" size={12} color={THEME.error} />
                    <Text style={styles.deletePillText}>Hapus</Text>
                  </ScalePressable>
                </View>
              </View>
            </View>
          );
        }}
      />

      {/* Modal Hapus Aktivitas dengan Alasan (tidak disimpan ke riwayat) */}
      <Modal visible={deletingTx !== null} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Hapus Aktivitas</Text>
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
              placeholder="Alasan ingin menghapus aktivitas ini..."
              placeholderTextColor="#94A3B8"
              value={deleteReason}
              onChangeText={setDeleteReason}
              autoFocus
            />
            <ScalePressable style={styles.deleteConfirmBtn} onPress={handleConfirmDelete}>
              <Text style={styles.deleteConfirmText}>Hapus Aktivitas</Text>
            </ScalePressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal Edit Aktivitas */}
      <Modal visible={editingTx !== null} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Aktivitas</Text>
              <Pressable onPress={() => setEditingTx(null)}>
                <Feather name="x" size={20} color={THEME.textMuted} />
              </Pressable>
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['expense', 'income'] as const).map((t) => {
                const active = editType === t;
                return (
                  <Pressable
                    key={t}
                    style={[
                      styles.filterChip,
                      { flex: 1, alignItems: 'center' },
                      active && styles.filterChipActive,
                    ]}
                    onPress={() => {
                      setEditType(t);
                      const firstCat = categories.find((c) => c.defaultType === t);
                      if (firstCat) setEditCategoryId(firstCat.id);
                    }}
                  >
                    <Text style={[styles.filterText, active && styles.filterTextActive]}>
                      {t === 'expense' ? 'Pengeluaran' : 'Pemasukan'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.editAmountRow}>
              <Text style={styles.editRp}>Rp</Text>
              <TextInput
                style={styles.editAmountInput}
                keyboardType="numeric"
                value={editAmount}
                onChangeText={(t) => setEditAmount(formatNumberInput(t))}
              />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {categories
                  .filter((c) => c.defaultType === editType)
                  .map((cat) => {
                    const active = editCategoryId === cat.id;
                    return (
                      <Pressable
                        key={cat.id}
                        style={[styles.monthChip, active && styles.monthChipActive]}
                        onPress={() => setEditCategoryId(cat.id)}
                      >
                        <Text style={[styles.monthText, active && styles.monthTextActive]}>
                          {cat.label}
                        </Text>
                      </Pressable>
                    );
                  })}
              </View>
            </ScrollView>

            <TextInput
              style={styles.reasonInput}
              placeholder="Catatan transaksi..."
              placeholderTextColor="#94A3B8"
              value={editNote}
              onChangeText={setEditNote}
            />

            <ScalePressable style={styles.saveEditBtn} onPress={handleSaveEdit}>
              <Text style={styles.deleteConfirmText}>Simpan Perubahan</Text>
            </ScalePressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal Backup & Restore */}
      <Modal visible={backupModalVisible} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Backup & Restore Data</Text>
              <Pressable onPress={() => setBackupModalVisible(false)}>
                <Feather name="x" size={20} color={THEME.textMuted} />
              </Pressable>
            </View>
            <Text style={styles.modalSub}>
              Simpan data ke Drive/Catatan/WhatsApp lewat tombol Bagikan, atau tempel teks JSON backup untuk memulihkan data.
            </Text>
            <ScalePressable style={styles.saveEditBtn} onPress={handleShareBackup}>
              <Text style={styles.deleteConfirmText}>Export / Bagikan Backup JSON</Text>
            </ScalePressable>
            <TextInput
              style={[styles.reasonInput, { minHeight: 90, textAlignVertical: 'top' }]}
              multiline
              placeholder="Tempel teks JSON backup di sini untuk restore..."
              placeholderTextColor="#94A3B8"
              value={restoreText}
              onChangeText={setRestoreText}
            />
            <ScalePressable
              style={[styles.saveEditBtn, { backgroundColor: THEME.secondary }]}
              onPress={handleRestoreBackup}
            >
              <Text style={styles.deleteConfirmText}>Pulihkan Data dari JSON</Text>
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
  backBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: THEME.background,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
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
  deletePillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.errorBg,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  deletePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.error,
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
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: THEME.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: THEME.text,
    paddingVertical: 2,
  },
  monthRow: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 2,
    gap: 6,
  },
  monthChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  monthChipActive: {
    backgroundColor: '#E6F4F1',
    borderColor: THEME.primary,
  },
  monthText: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.textMuted,
  },
  monthTextActive: {
    color: THEME.primary,
    fontWeight: '700',
  },
  editPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E6F4F1',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  editPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.primary,
  },
  editAmountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.background,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  editRp: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.textMuted,
    marginRight: 6,
  },
  editAmountInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 16,
    fontWeight: '800',
    color: THEME.text,
  },
  saveEditBtn: {
    backgroundColor: THEME.primary,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
  },
});
