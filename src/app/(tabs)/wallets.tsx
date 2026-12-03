import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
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
import { AppHeader } from '../../components/AppHeader';
import { useFinance } from '../../store/FinanceContext';
import { THEME } from '../../theme/colors';
import { formatIDR } from '../../utils/financeEngine';

const WALLET_SUBTITLES: Record<string, string> = {
  shopeepay: 'E-Wallet • Belanja & Jajan',
  dana: 'E-Wallet • QRIS Harian',
  bank: 'Bank • Rekening Utama',
  cash: 'Uang Fisik di Dompet',
};

export default function WalletsScreen() {
  const { wallets, transactions, analytics, addTransaction } = useFinance();

  const [fromWallet, setFromWallet] = useState('bank');
  const [toWallet, setToWallet] = useState('dana');
  const [amountInput, setAmountInput] = useState('200000');

  const walletMap = new Map(wallets.map((w) => [w.id, w]));
  const recentTransfers = transactions.filter((t) => t.type === 'transfer').slice(0, 5);

  const parsedAmount = parseInt(amountInput.replace(/\D/g, ''), 10) || 0;
  const fromName = walletMap.get(fromWallet)?.name ?? '';
  const toName = walletMap.get(toWallet)?.name ?? '';

  const handleTransfer = () => {
    if (parsedAmount <= 0) {
      Alert.alert('Nominal Kosong', 'Masukkan nominal transfer lebih dari Rp 0.');
      return;
    }
    if (fromWallet === toWallet) {
      Alert.alert('Dompet Sama', 'Pilih dompet tujuan yang berbeda.');
      return;
    }
    addTransaction({
      type: 'transfer',
      amount: parsedAmount,
      walletId: fromWallet,
      toWalletId: toWallet,
      categoryId: 'transfer',
      note: `Top-Up ${toName} dari ${fromName}`,
      source: 'manual',
    });
    Alert.alert(
      'Saldo Dipindahkan',
      `${formatIDR(parsedAmount)} berhasil dipindah dari ${fromName} ke ${toName}.`
    );
    setAmountInput('');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <AppHeader
        title="Dompet Kamu"
        subtitle={`Total: ${formatIDR(analytics.totalBalance)}`}
      />
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>

        {/* Wallet List */}
        <View style={styles.card}>
          {wallets.map((w, idx) => (
            <Pressable
              key={w.id}
              style={[styles.walletRow, idx < wallets.length - 1 && styles.rowDivider]}
              onPress={() => router.push({ pathname: '/(tabs)/history', params: { walletId: w.id } })}
            >
              <View style={[styles.walletIcon, { backgroundColor: w.accentColor }]}>
                <Feather name={w.icon as keyof typeof Feather.glyphMap} size={18} color={w.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.walletName}>{w.name}</Text>
                <Text style={styles.walletSub}>{WALLET_SUBTITLES[w.id] ?? w.type}</Text>
              </View>
              <Text style={styles.walletBal}>{formatIDR(w.balance)}</Text>
            </Pressable>
          ))}
        </View>

        {/* Transfer / Top-Up Dompet */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Transfer / Top-Up Dompet</Text>
          <Text style={styles.cardSub}>
            Dicatat sebagai perpindahan saldo, bukan pengeluaran
          </Text>

          <Text style={styles.fieldLabel}>Dari Dompet</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
            {wallets.map((w) => {
              const active = fromWallet === w.id;
              return (
                <Pressable
                  key={w.id}
                  style={[
                    styles.chip,
                    active && { backgroundColor: THEME.primary, borderColor: THEME.primary },
                  ]}
                  onPress={() => setFromWallet(w.id)}
                >
                  <Text style={[styles.chipText, active && { color: '#FFFFFF' }]}>{w.name}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={styles.fieldLabel}>Ke Dompet</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
            {wallets.map((w) => {
              const active = toWallet === w.id;
              return (
                <Pressable
                  key={w.id}
                  style={[
                    styles.chip,
                    active && { backgroundColor: w.color, borderColor: w.color },
                  ]}
                  onPress={() => setToWallet(w.id)}
                >
                  <Text style={[styles.chipText, active && { color: '#FFFFFF' }]}>{w.name}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={styles.fieldLabel}>Nominal Transfer</Text>
          <View style={styles.amountBox}>
            <Text style={styles.rpPrefix}>Rp</Text>
            <TextInput
              style={styles.amountInput}
              keyboardType="numeric"
              value={amountInput}
              onChangeText={setAmountInput}
              placeholder="200000"
              placeholderTextColor="#94A3B8"
            />
          </View>

          {parsedAmount > 0 && fromWallet !== toWallet && (
            <View style={styles.infoBox}>
              <Feather name="info" size={14} color={THEME.primary} />
              <Text style={styles.infoText}>
                Saldo {fromName} berkurang {formatIDR(parsedAmount)}, saldo {toName} bertambah{' '}
                {formatIDR(parsedAmount)}. Perhitungan boros tetap akurat.
              </Text>
            </View>
          )}

          <Pressable style={styles.transferBtn} onPress={handleTransfer}>
            <Feather name="repeat" size={16} color="#FFFFFF" />
            <Text style={styles.transferBtnText}>Pindahkan Saldo Sekarang</Text>
          </Pressable>
        </View>

        {/* Perpindahan Terbaru */}
        <View style={styles.card}>
          <View style={styles.sectionTop}>
            <Text style={styles.cardTitle}>Perpindahan Terbaru</Text>
            <View style={styles.pillMuted}>
              <Text style={styles.pillMutedText}>Bukan pengeluaran</Text>
            </View>
          </View>

          {recentTransfers.length === 0 ? (
            <Text style={styles.emptyText}>Belum ada riwayat transfer antar dompet.</Text>
          ) : (
            recentTransfers.map((tx, idx) => {
              const from = walletMap.get(tx.walletId)?.name ?? '';
              const to = tx.toWalletId ? walletMap.get(tx.toWalletId)?.name ?? '' : '';
              const dateStr = new Date(tx.dateISO).toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              });
              return (
                <View
                  key={tx.id}
                  style={[styles.txRow, idx < recentTransfers.length - 1 && styles.rowDivider]}
                >
                  <View style={styles.txIcon}>
                    <Feather name="repeat" size={15} color="#2563EB" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.txTitle}>
                      {from} → {to}
                    </Text>
                    <Text style={styles.txSub}>
                      {tx.note} • {dateStr}
                    </Text>
                  </View>
                  <Text style={styles.txAmount}>{formatIDR(tx.amount)}</Text>
                </View>
              );
            })
          )}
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
  card: {
    backgroundColor: THEME.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    marginBottom: 14,
  },
  walletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: THEME.surfaceMuted,
  },
  walletIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletName: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.text,
  },
  walletSub: {
    fontSize: 11,
    color: THEME.textMuted,
    marginTop: 2,
  },
  walletBal: {
    fontSize: 14,
    fontWeight: '800',
    color: THEME.text,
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
    marginBottom: 6,
  },
  chipRow: {
    marginBottom: 12,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.background,
    marginRight: 8,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.text,
  },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.background,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  rpPrefix: {
    fontSize: 15,
    fontWeight: '700',
    color: THEME.textMuted,
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 16,
    fontWeight: '700',
    color: THEME.text,
  },
  infoBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#E6F4F1',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  infoText: {
    fontSize: 11,
    color: THEME.primary,
    flex: 1,
  },
  transferBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: THEME.primary,
    paddingVertical: 13,
    borderRadius: 12,
  },
  transferBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  sectionTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  pillMuted: {
    backgroundColor: THEME.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pillMutedText: {
    fontSize: 10,
    fontWeight: '600',
    color: THEME.secondary,
  },
  emptyText: {
    fontSize: 12,
    color: THEME.textMuted,
    textAlign: 'center',
    paddingVertical: 12,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  txIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  txTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.text,
  },
  txSub: {
    fontSize: 11,
    color: THEME.textMuted,
    marginTop: 2,
  },
  txAmount: {
    fontSize: 13,
    fontWeight: '800',
    color: '#2563EB',
  },
});
