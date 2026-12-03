import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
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
import { AppHeader } from '../../components/AppHeader';
import { useFinance } from '../../store/FinanceContext';
import { TransactionType } from '../../types/finance';
import { evaluateCalcExpression, formatIDR } from '../../utils/financeEngine';
import { parseReceiptText, SAMPLE_RECEIPT_TEXTS } from '../../utils/receiptParser';

const KEYPAD_ROWS = [
  ['7', '8', '9', '÷'],
  ['4', '5', '6', '×'],
  ['1', '2', '3', '-'],
  ['C', '0', '000', '+'],
];

export default function QuickInputScreen() {
  const { openOcr } = useLocalSearchParams<{ openOcr?: string }>();
  const { wallets, categories, addTransaction } = useFinance();

  const [txType, setTxType] = useState<TransactionType>('expense');
  const [expr, setExpr] = useState('0');
  const [walletId, setWalletId] = useState('shopeepay');
  const [toWalletId, setToWalletId] = useState('dana');
  const [categoryId, setCategoryId] = useState('food');
  const [note, setNote] = useState('');
  const [source, setSource] = useState<'manual' | 'ocr'>('manual');

  // Receipt / OCR modal state
  const [ocrModalVisible, setOcrModalVisible] = useState(false);
  const [receiptText, setReceiptText] = useState('');
  const [pickedImageUri, setPickedImageUri] = useState<string | null>(null);

  useEffect(() => {
    if (openOcr === '1') {
      setOcrModalVisible(true);
    }
  }, [openOcr]);

  const computedAmount = useMemo(() => evaluateCalcExpression(expr), [expr]);

  const filteredCategories = useMemo(() => {
    if (txType === 'transfer') return categories.filter((c) => c.id === 'transfer');
    return categories.filter((c) => c.defaultType === txType && c.id !== 'transfer');
  }, [categories, txType]);

  const triggerHaptic = () => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
  };

  const handleTypeChange = (nextType: TransactionType) => {
    triggerHaptic();
    setTxType(nextType);
    if (nextType === 'transfer') {
      setCategoryId('transfer');
    } else if (nextType === 'income') {
      setCategoryId('salary');
    } else {
      setCategoryId('food');
    }
  };

  const handleKeyPress = (key: string) => {
    triggerHaptic();
    if (key === 'C') {
      setExpr('0');
      return;
    }
    const isOperator = ['+', '-', '×', '÷'].includes(key);
    setExpr((prev) => {
      if (prev === '0' && !isOperator) {
        return key === '000' ? '0' : key;
      }
      const lastChar = prev.slice(-1);
      if (isOperator && ['+', '-', '×', '÷'].includes(lastChar)) {
        return prev.slice(0, -1) + key;
      }
      return prev + key;
    });
  };

  const handleBackspace = () => {
    triggerHaptic();
    setExpr((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
  };

  const handlePickScreenshot = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Izin Galeri Diperlukan', 'Aktifkan izin galeri untuk memilih screenshot struk.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]) {
      setPickedImageUri(result.assets[0].uri);
    }
  };

  const handleApplyReceiptText = () => {
    if (!receiptText.trim()) {
      Alert.alert('Teks Kosong', 'Tempel teks struk/notifikasi atau pilih contoh struk dulu.');
      return;
    }
    const parsed = parseReceiptText(receiptText);
    setTxType(parsed.type);
    setWalletId(parsed.walletId);
    if (parsed.type === 'transfer') {
      setToWalletId(parsed.walletId === 'dana' ? 'shopeepay' : 'dana');
    }
    setCategoryId(parsed.categoryId);
    setNote(parsed.note);
    setExpr(String(parsed.amount || 0));
    setSource('ocr');
    setOcrModalVisible(false);
  };

  const handleSave = () => {
    if (computedAmount <= 0) {
      Alert.alert('Nominal Kosong', 'Masukkan nominal transaksi lebih dari Rp 0.');
      return;
    }
    if (txType === 'transfer' && walletId === toWalletId) {
      Alert.alert('Dompet Sama', 'Pilih dompet tujuan yang berbeda untuk transfer/top-up.');
      return;
    }

    addTransaction({
      type: txType,
      amount: computedAmount,
      walletId,
      toWalletId: txType === 'transfer' ? toWalletId : undefined,
      categoryId,
      note,
      source,
    });

    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }

    setExpr('0');
    setNote('');
    setSource('manual');
    setPickedImageUri(null);
    router.push('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <AppHeader
        title="Catat Cepat"
        subtitle="Kalkulator langsung & Scan Struk"
        rightSlot={
          <Pressable style={styles.ocrButton} onPress={() => setOcrModalVisible(true)}>
            <Feather name="camera" size={15} color="#005C55" />
            <Text style={styles.ocrButtonText}>Scan Struk</Text>
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>

        {/* Transaction Type Tabs */}
        <View style={styles.typeTabs}>
          {(['expense', 'income', 'transfer'] as TransactionType[]).map((t) => {
            const active = txType === t;
            const label = t === 'expense' ? 'Pengeluaran' : t === 'income' ? 'Pemasukan' : 'Top-Up / Transfer';
            return (
              <Pressable
                key={t}
                style={[styles.typeTab, active && styles.typeTabActive]}
                onPress={() => handleTypeChange(t)}
              >
                <Text style={[styles.typeTabText, active && styles.typeTabTextActive]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Calculator Display */}
        <View style={styles.displayCard}>
          <View style={styles.displayTop}>
            <Text style={styles.exprText} numberOfLines={1}>
              {expr}
            </Text>
            <Pressable onPress={handleBackspace} hitSlop={8}>
              <Feather name="delete" size={20} color="#64748B" />
            </Pressable>
          </View>
          <Text style={styles.computedText}>{formatIDR(computedAmount)}</Text>
        </View>

        {/* Wallet Selector */}
        <Text style={styles.label}>{txType === 'transfer' ? 'Dari Dompet' : 'Pilih Dompet'}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
          {wallets.map((w) => {
            const selected = walletId === w.id;
            return (
              <Pressable
                key={w.id}
                style={[
                  styles.chip,
                  selected && { backgroundColor: w.color, borderColor: w.color },
                ]}
                onPress={() => {
                  triggerHaptic();
                  setWalletId(w.id);
                }}
              >
                <Text style={[styles.chipText, selected && { color: '#FFFFFF' }]}>{w.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Target Wallet for Transfer */}
        {txType === 'transfer' && (
          <>
            <Text style={styles.label}>Ke Dompet Tujuan</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
              {wallets.map((w) => {
                const selected = toWalletId === w.id;
                return (
                  <Pressable
                    key={w.id}
                    style={[
                      styles.chip,
                      selected && { backgroundColor: w.color, borderColor: w.color },
                    ]}
                    onPress={() => {
                      triggerHaptic();
                      setToWalletId(w.id);
                    }}
                  >
                    <Text style={[styles.chipText, selected && { color: '#FFFFFF' }]}>{w.name}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </>
        )}

        {/* Category Selector */}
        {txType !== 'transfer' && (
          <>
            <Text style={styles.label}>Kategori (1-Tap)</Text>
            <View style={styles.catGrid}>
              {filteredCategories.map((cat) => {
                const selected = categoryId === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    style={[styles.catChip, selected && styles.catChipActive]}
                    onPress={() => {
                      triggerHaptic();
                      setCategoryId(cat.id);
                    }}
                  >
                    <Feather
                      name={cat.icon as keyof typeof Feather.glyphMap}
                      size={14}
                      color={selected ? '#FFFFFF' : '#475569'}
                    />
                    <Text style={[styles.catChipText, selected && { color: '#FFFFFF' }]}>
                      {cat.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        {/* Note */}
        <TextInput
          style={styles.noteInput}
          placeholder="Catatan singkat (misal: Kopi Kenangan, Top-Up DANA)..."
          placeholderTextColor="#94A3B8"
          value={note}
          onChangeText={setNote}
        />

        {/* Calculator Keypad */}
        <View style={styles.keypad}>
          {KEYPAD_ROWS.map((row, rIdx) => (
            <View key={rIdx} style={styles.keypadRow}>
              {row.map((key) => {
                const isOp = ['+', '-', '×', '÷'].includes(key);
                const isClear = key === 'C';
                return (
                  <Pressable
                    key={key}
                    style={({ pressed }) => [
                      styles.keyBtn,
                      isOp && styles.keyBtnOp,
                      isClear && styles.keyBtnClear,
                      pressed && { opacity: 0.7 },
                    ]}
                    onPress={() => handleKeyPress(key)}
                  >
                    <Text
                      style={[
                        styles.keyText,
                        isOp && styles.keyTextOp,
                        isClear && styles.keyTextClear,
                      ]}
                    >
                      {key}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>

        <Pressable style={styles.saveBtn} onPress={handleSave}>
          <Feather name="check-circle" size={18} color="#FFFFFF" />
          <Text style={styles.saveBtnText}>
            {computedAmount > 0 ? `Simpan ${formatIDR(computedAmount)}` : 'Simpan Transaksi'}
          </Text>
        </Pressable>
      </ScrollView>

      {/* Modal Scan / Paste Struk ShopeePay & DANA */}
      <Modal visible={ocrModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Import Struk ShopeePay / DANA</Text>
              <Pressable onPress={() => setOcrModalVisible(false)}>
                <Feather name="x" size={22} color="#475569" />
              </Pressable>
            </View>

            <Pressable style={styles.pickImageBtn} onPress={handlePickScreenshot}>
              <Feather name="image" size={16} color="#0F766E" />
              <Text style={styles.pickImageText}>
                {pickedImageUri ? 'Ganti Screenshot Struk' : 'Pilih Screenshot dari Galeri'}
              </Text>
            </Pressable>

            {pickedImageUri && (
              <Image source={{ uri: pickedImageUri }} style={styles.previewImg} resizeMode="contain" />
            )}

            <Text style={styles.modalSub}>
              Tempel teks struk/notifikasi (atau coba contoh cepat di bawah):
            </Text>

            <View style={styles.sampleRow}>
              {SAMPLE_RECEIPT_TEXTS.map((sample) => (
                <Pressable
                  key={sample.label}
                  style={styles.sampleChip}
                  onPress={() => setReceiptText(sample.text)}
                >
                  <Text style={styles.sampleChipText}>{sample.label}</Text>
                </Pressable>
              ))}
            </View>

            <TextInput
              style={styles.receiptInput}
              multiline
              numberOfLines={5}
              placeholder="Contoh: ShopeePay Pembayaran Berhasil Rp 38.500 Merchant: Kopi Kenangan"
              placeholderTextColor="#94A3B8"
              value={receiptText}
              onChangeText={setReceiptText}
            />

            <Pressable style={styles.saveBtn} onPress={handleApplyReceiptText}>
              <Feather name="zap" size={18} color="#FFFFFF" />
              <Text style={styles.saveBtnText}>Ekstrak Otomatis ke Form</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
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
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  ocrButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  ocrButtonText: {
    color: '#0F766E',
    fontWeight: '700',
    fontSize: 12,
  },
  typeTabs: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    padding: 4,
    marginBottom: 12,
  },
  typeTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
  },
  typeTabActive: {
    backgroundColor: '#FFFFFF',
  },
  typeTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  typeTabTextActive: {
    color: '#0F172A',
    fontWeight: '700',
  },
  displayCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  displayTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  exprText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
    flex: 1,
  },
  computedText: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 8,
  },
  chipRow: {
    marginBottom: 14,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    marginRight: 8,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  catChipActive: {
    backgroundColor: '#0F766E',
    borderColor: '#0F766E',
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  noteInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0F172A',
    marginBottom: 12,
  },
  keypad: {
    gap: 8,
    marginBottom: 14,
  },
  keypadRow: {
    flexDirection: 'row',
    gap: 8,
  },
  keyBtn: {
    flex: 1,
    height: 48,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  keyBtnOp: {
    backgroundColor: '#F1F5F9',
  },
  keyBtnClear: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  keyText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  keyTextOp: {
    color: '#0F766E',
  },
  keyTextClear: {
    color: '#DC2626',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0F766E',
    paddingVertical: 14,
    borderRadius: 14,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 32,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  pickImageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#0F766E',
    backgroundColor: '#F0FDFA',
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  pickImageText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F766E',
  },
  previewImg: {
    width: '100%',
    height: 120,
    borderRadius: 10,
    marginBottom: 12,
    backgroundColor: '#F1F5F9',
  },
  modalSub: {
    fontSize: 12,
    color: '#475569',
    marginBottom: 8,
  },
  sampleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  sampleChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  sampleChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
  },
  receiptInput: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    minHeight: 100,
    textAlignVertical: 'top',
    fontSize: 13,
    color: '#0F172A',
    marginBottom: 14,
  },
});
