import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { FadeSlideIn, ScalePressable } from '../../components/AnimatedViews';
import { AppHeader } from '../../components/AppHeader';
import { FeedbackModal, FeedbackState } from '../../components/FeedbackModal';
import { useFinance } from '../../store/FinanceContext';
import { THEME } from '../../theme/colors';
import { TransactionType } from '../../types/finance';
import {
  formatCompactIDR,
  formatIDR,
  formatNumberInput,
  parseNumberInput,
} from '../../utils/financeEngine';
import { parseReceiptText, scanReceiptImageBase64 } from '../../utils/receiptParser';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const QUICK_AMOUNTS = [10000, 20000, 50000, 100000];

export default function QuickInputScreen() {
  const { openOcr } = useLocalSearchParams<{ openOcr?: string }>();
  const { categories, addTransaction } = useFinance();
  const insets = useSafeAreaInsets();

  const [txType, setTxType] = useState<TransactionType>('expense');
  const [amountText, setAmountText] = useState('');
  const [categoryId, setCategoryId] = useState('food');
  const [note, setNote] = useState('');
  const [source, setSource] = useState<'manual' | 'ocr'>('manual');
  const [ewalletLabel, setEwalletLabel] = useState<string | undefined>(undefined);

  const [ocrModalVisible, setOcrModalVisible] = useState(false);
  const [ocrMode, setOcrMode] = useState<'image' | 'text'>('image');
  const [receiptText, setReceiptText] = useState('');
  const [pickedImageUri, setPickedImageUri] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [imgAmount, setImgAmount] = useState('');
  const [imgNote, setImgNote] = useState('');
  const [feedback, setFeedback] = useState<FeedbackState>({
    visible: false,
    type: 'info',
    title: '',
    message: '',
  });

  const showFeedback = (type: FeedbackState['type'], title: string, message: string) => {
    setFeedback({ visible: true, type, title, message });
  };

  useEffect(() => {
    if (openOcr === '1') {
      setOcrModalVisible(true);
    }
  }, [openOcr]);

  const parsedAmount = useMemo(
    () => parseNumberInput(amountText),
    [amountText]
  );

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.defaultType === txType && c.id !== 'saving_tx'),
    [categories, txType]
  );

  const triggerHaptic = () => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
  };

  const handleTypeChange = (nextType: TransactionType) => {
    triggerHaptic();
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setTxType(nextType);
    setCategoryId(nextType === 'income' ? 'salary' : 'food');
  };

  const handleAddQuickAmount = (delta: number) => {
    triggerHaptic();
    setAmountText(formatNumberInput(String(parsedAmount + delta)));
  };

  const handlePickScreenshot = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showFeedback('error', 'Izin Galeri Diperlukan', 'Aktifkan izin galeri untuk memilih screenshot struk.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      base64: true,
    });
    if (result.canceled || !result.assets[0]) return;

    const asset = result.assets[0];
    setPickedImageUri(asset.uri);

    if (!asset.base64) {
      showFeedback('info', 'Gambar Terpilih', 'Silakan isi nominal jika tidak terbaca otomatis.');
      return;
    }

    setIsScanning(true);
    try {
      const { parsed } = await scanReceiptImageBase64(
        asset.base64,
        asset.mimeType ?? 'image/jpeg'
      );
      setTxType(parsed.type);
      setCategoryId(parsed.categoryId);
      setEwalletLabel(parsed.ewalletLabel);
      setImgAmount(parsed.amount > 0 ? formatNumberInput(String(parsed.amount)) : '');
      setImgNote(parsed.note);

      if (parsed.amount > 0) {
        setAmountText(formatNumberInput(String(parsed.amount)));
        setNote(parsed.note);
        setSource('ocr');
      } else {
        showFeedback('info', 'Nominal Tidak Terdeteksi', 'Teks terbaca, tapi nominal tidak ditemukan. Silakan isi manual.');
      }
    } catch {
      showFeedback(
        'error',
        'Scan Otomatis Gagal',
        'Pastikan internet aktif untuk scan gambar otomatis, atau isi nominal di bawah.'
      );
    } finally {
      setIsScanning(false);
    }
  };

  const handleApplyReceiptText = () => {
    if (!receiptText.trim()) {
      showFeedback('error', 'Teks Kosong', 'Tempel teks notifikasi atau struk terlebih dahulu.');
      return;
    }
    const parsed = parseReceiptText(receiptText);
    setTxType(parsed.type);
    setCategoryId(parsed.categoryId);
    setNote(parsed.note);
    setAmountText(parsed.amount > 0 ? formatNumberInput(String(parsed.amount)) : '');
    setSource('ocr');
    setEwalletLabel(parsed.ewalletLabel);
    setOcrModalVisible(false);
  };

  const handleApplyScreenshot = () => {
    const amountNum = parseNumberInput(imgAmount);
    if (amountNum <= 0) {
      showFeedback('error', 'Nominal Kosong', 'Masukkan nominal yang tertera di screenshot.');
      return;
    }
    setTxType('expense');
    setAmountText(formatNumberInput(String(amountNum)));
    if (imgNote.trim()) setNote(imgNote.trim());
    setSource('ocr');
    setEwalletLabel('E-Wallet');
    setOcrModalVisible(false);
  };

  const handleSave = () => {
    if (parsedAmount <= 0) {
      showFeedback('error', 'Nominal Kosong', 'Masukkan nominal transaksi lebih dari Rp 0.');
      return;
    }

    addTransaction({
      type: txType,
      amount: parsedAmount,
      categoryId,
      note,
      source,
      ewalletLabel,
    });

    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }

    setAmountText('');
    setNote('');
    setSource('manual');
    setEwalletLabel(undefined);
    setPickedImageUri(null);
    router.push('/(tabs)');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <AppHeader
        title="Catat Transaksi"
        rightSlot={
          <ScalePressable style={styles.ocrButton} onPress={() => setOcrModalVisible(true)}>
            <Feather name="camera" size={15} color={THEME.primary} />
            <Text style={styles.ocrButtonText}>Scan Struk</Text>
          </ScalePressable>
        }
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Transaction Type Tabs */}
          <View style={styles.typeTabs}>
            {(['expense', 'income'] as TransactionType[]).map((t) => {
              const active = txType === t;
              const label = t === 'expense' ? 'Pengeluaran' : 'Pemasukan';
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

          {/* Direct Nominal Input Card */}
          <FadeSlideIn delay={0}>
            <View style={styles.amountCard}>
              <Text style={styles.label}>Nominal</Text>
              <View style={styles.amountInputRow}>
                <Text style={styles.rpPrefix}>Rp</Text>
                <TextInput
                  style={styles.amountInput}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#CBD5E1"
                  value={amountText}
                  onChangeText={(t) => setAmountText(formatNumberInput(t))}
                />
                {parsedAmount > 0 && (
                  <Pressable onPress={() => setAmountText('')} hitSlop={8}>
                    <Feather name="x-circle" size={18} color={THEME.textMuted} />
                  </Pressable>
                )}
              </View>

              {/* Quick Amount Presets */}
              <View style={styles.quickRow}>
                {QUICK_AMOUNTS.map((val) => (
                  <ScalePressable
                    key={val}
                    scaleTo={0.93}
                    style={styles.quickChip}
                    onPress={() => handleAddQuickAmount(val)}
                  >
                    <Text style={styles.quickChipText}>+{formatCompactIDR(val).replace('Rp ', '')}</Text>
                  </ScalePressable>
                ))}
              </View>
            </View>
          </FadeSlideIn>

          {/* Category Selector (Only for Pengeluaran) */}
          {txType === 'expense' && (
            <FadeSlideIn delay={50}>
              <Text style={styles.label}>Kategori</Text>
              <View style={styles.catGrid}>
                {filteredCategories.map((cat) => {
                  const selected = categoryId === cat.id;
                  return (
                    <ScalePressable
                      key={cat.id}
                      scaleTo={0.94}
                      style={[styles.catChip, selected && styles.catChipActive]}
                      onPress={() => {
                        triggerHaptic();
                        setCategoryId(cat.id);
                      }}
                    >
                      <Feather
                        name={cat.icon as keyof typeof Feather.glyphMap}
                        size={14}
                        color={selected ? '#FFFFFF' : THEME.secondary}
                      />
                      <Text style={[styles.catChipText, selected && { color: '#FFFFFF' }]}>
                        {cat.label}
                      </Text>
                    </ScalePressable>
                  );
                })}
              </View>
            </FadeSlideIn>
          )}

          {/* Note */}
          <FadeSlideIn delay={90}>
            <Text style={styles.label}>Catatan (opsional)</Text>
            <TextInput
              style={styles.noteInput}
              placeholder={
                txType === 'income'
                  ? 'Contoh: Gaji, Bonus, Transfer masuk...'
                  : 'Contoh: Kopi Kenangan, Bayar QRIS...'
              }
              placeholderTextColor="#94A3B8"
              value={note}
              onChangeText={setNote}
            />
          </FadeSlideIn>
        </ScrollView>

        {/* Responsive Sticky Action Bar Above Keyboard */}
        <View style={[styles.stickyFooter, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <ScalePressable style={styles.saveBtn} onPress={handleSave}>
            <Feather name="check-circle" size={18} color="#FFFFFF" />
            <Text style={styles.saveBtnText}>
              {parsedAmount > 0 ? `Simpan ${formatIDR(parsedAmount)}` : 'Simpan Transaksi'}
            </Text>
          </ScalePressable>
        </View>
      </KeyboardAvoidingView>

      {/* Modal Scan / Paste Struk E-Wallet */}
      <Modal visible={ocrModalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Catat dari Struk / Notif</Text>
              <Pressable onPress={() => setOcrModalVisible(false)}>
                <Feather name="x" size={22} color={THEME.textMuted} />
              </Pressable>
            </View>

            <View style={styles.typeTabs}>
              <Pressable
                style={[styles.typeTab, ocrMode === 'image' && styles.typeTabActive]}
                onPress={() => setOcrMode('image')}
              >
                <Text style={[styles.typeTabText, ocrMode === 'image' && styles.typeTabTextActive]}>
                  Screenshot
                </Text>
              </Pressable>
              <Pressable
                style={[styles.typeTab, ocrMode === 'text' && styles.typeTabActive]}
                onPress={() => setOcrMode('text')}
              >
                <Text style={[styles.typeTabText, ocrMode === 'text' && styles.typeTabTextActive]}>
                  Teks Notifikasi
                </Text>
              </Pressable>
            </View>

            {ocrMode === 'image' ? (
              <>
                <Pressable style={styles.pickImageBtn} onPress={handlePickScreenshot}>
                  <Feather name="image" size={16} color={THEME.primary} />
                  <Text style={styles.pickImageText}>
                    {pickedImageUri ? 'Ganti Screenshot Struk' : 'Pilih Screenshot dari Galeri'}
                  </Text>
                </Pressable>

                {isScanning && (
                  <View style={styles.scanningRow}>
                    <ActivityIndicator size="small" color={THEME.primary} />
                    <Text style={styles.scanningText}>Membaca nominal & merchant dari struk...</Text>
                  </View>
                )}

                {pickedImageUri && !isScanning && (
                  <>
                    <Image
                      source={{ uri: pickedImageUri }}
                      style={styles.previewImg}
                      resizeMode="contain"
                    />
                    <TextInput
                      style={styles.noteInput}
                      keyboardType="numeric"
                      placeholder="Nominal di struk (Rp)"
                      placeholderTextColor="#94A3B8"
                      value={imgAmount}
                      onChangeText={(t) => setImgAmount(formatNumberInput(t))}
                    />
                    <TextInput
                      style={styles.noteInput}
                      placeholder="Keterangan / Merchant (opsional)"
                      placeholderTextColor="#94A3B8"
                      value={imgNote}
                      onChangeText={setImgNote}
                    />
                    <ScalePressable style={styles.saveBtn} onPress={handleApplyScreenshot}>
                      <Feather name="check" size={18} color="#FFFFFF" />
                      <Text style={styles.saveBtnText}>Gunakan ke Form</Text>
                    </ScalePressable>
                  </>
                )}
              </>
            ) : (
              <>
                <Text style={styles.modalSub}>
                  Tempel teks notifikasi E-Wallet untuk diekstrak otomatis:
                </Text>
                <TextInput
                  style={styles.receiptInput}
                  multiline
                  numberOfLines={5}
                  placeholder="Tempel teks notifikasi di sini..."
                  placeholderTextColor="#94A3B8"
                  value={receiptText}
                  onChangeText={setReceiptText}
                />
                <ScalePressable style={styles.saveBtn} onPress={handleApplyReceiptText}>
                  <Feather name="zap" size={18} color="#FFFFFF" />
                  <Text style={styles.saveBtnText}>Ekstrak Otomatis</Text>
                </ScalePressable>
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
    paddingBottom: 32,
  },
  ocrButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#E6F4F1',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  ocrButtonText: {
    color: THEME.primary,
    fontWeight: '700',
    fontSize: 12,
  },
  typeTabs: {
    flexDirection: 'row',
    backgroundColor: THEME.surfaceMuted,
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },
  typeTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  typeTabActive: {
    backgroundColor: THEME.surface,
  },
  typeTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.textMuted,
  },
  typeTabTextActive: {
    color: THEME.primary,
    fontWeight: '700',
  },
  amountCard: {
    backgroundColor: THEME.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    marginBottom: 16,
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1.5,
    borderBottomColor: THEME.surfaceMuted,
    paddingBottom: 8,
    marginBottom: 12,
  },
  rpPrefix: {
    fontSize: 22,
    fontWeight: '700',
    color: THEME.textMuted,
    marginRight: 8,
  },
  amountInput: {
    flex: 1,
    fontSize: 30,
    fontWeight: '800',
    color: THEME.text,
    paddingVertical: 4,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickChip: {
    flex: 1,
    backgroundColor: THEME.surfaceMuted,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  quickChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.primary,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.secondary,
    marginBottom: 8,
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  catChipActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.text,
  },
  noteInput: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: THEME.text,
    marginBottom: 18,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: THEME.primary,
    paddingVertical: 15,
    borderRadius: 14,
  },
  stickyFooter: {
    backgroundColor: THEME.background,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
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
    backgroundColor: THEME.surface,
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
    color: THEME.text,
  },
  pickImageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: THEME.primary,
    backgroundColor: '#E6F4F1',
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  pickImageText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.primary,
  },
  previewImg: {
    width: '100%',
    height: 120,
    borderRadius: 10,
    marginBottom: 12,
    backgroundColor: THEME.surfaceMuted,
  },
  scanningRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
  },
  scanningText: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.primary,
  },
  modalSub: {
    fontSize: 12,
    color: THEME.textMuted,
    marginBottom: 8,
  },
  receiptInput: {
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    padding: 12,
    minHeight: 100,
    textAlignVertical: 'top',
    fontSize: 13,
    color: THEME.text,
    marginBottom: 14,
  },
});
