import { Feather } from '@expo/vector-icons';
import * as Location from 'expo-location';
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { THEME } from '../theme/colors';
import { formatCompactIDR, formatIDR } from '../utils/financeEngine';
import {
  LocationExpenseEstimate,
  estimateDailyExpenseByLocation,
} from '../utils/locationExpenseEstimator';
import { ScalePressable } from './AnimatedViews';

interface LocationExpenseCardProps {
  safeToSpendToday: number;
}

export function LocationExpenseCard({ safeToSpendToday }: LocationExpenseCardProps) {
  const [loading, setLoading] = useState(false);
  const [estimate, setEstimate] = useState<LocationExpenseEstimate | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleDetectLocation = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setErrorMsg('Izin lokasi ditolak. Aktifkan lokasi untuk estimasi biaya wilayah.');
        return;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const places = await Location.reverseGeocodeAsync({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });

      const place = places[0];
      const result = estimateDailyExpenseByLocation(
        place?.city,
        place?.subregion,
        place?.region
      );
      setEstimate(result);
    } catch {
      setErrorMsg('Gagal membaca lokasi GPS. Pastikan GPS aktif.');
    } finally {
      setLoading(false);
    }
  };

  const budgetCoversLocation =
    estimate && safeToSpendToday >= estimate.dailyEstimate;

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.left}>
          <View style={styles.iconWrap}>
            <Feather name="map-pin" size={16} color={THEME.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>
              {estimate ? `Lokasi: ${estimate.cityLabel}` : 'Perkiraan Pengeluaran Lokasi'}
            </Text>
            <Text style={styles.subtitle}>
              {estimate
                ? `Kategori: ${estimate.tierLabel}`
                : 'Hitung estimasi biaya harian sesuai posisi GPS kamu'}
            </Text>
          </View>
        </View>

        <ScalePressable
          style={styles.detectBtn}
          onPress={handleDetectLocation}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.detectBtnText}>{estimate ? 'Perbarui' : 'Cek Lokasi'}</Text>
          )}
        </ScalePressable>
      </View>

      {errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

      {estimate && (
        <View style={styles.detailBox}>
          <View style={styles.estimateRow}>
            <Text style={styles.estimateLabel}>Estimasi wajar / hari</Text>
            <Text style={styles.estimateVal}>{formatIDR(estimate.dailyEstimate)}</Text>
          </View>
          <Text style={styles.breakdown}>
            Makan ≈ {formatCompactIDR(estimate.foodEstimate)} · Transport ≈{' '}
            {formatCompactIDR(estimate.transportEstimate)} · Lainnya ≈{' '}
            {formatCompactIDR(estimate.otherEstimate)}
          </Text>
          <View
            style={[
              styles.compareBadge,
              { backgroundColor: budgetCoversLocation ? THEME.successBg : THEME.warningBg },
            ]}
          >
            <Text
              style={[
                styles.compareText,
                { color: budgetCoversLocation ? THEME.successText : THEME.warningText },
              ]}
            >
              {safeToSpendToday <= 0
                ? 'Atur budget terlebih dahulu untuk membandingkan.'
                : budgetCoversLocation
                ? `Safe-to-Spend (${formatCompactIDR(safeToSpendToday)}) aman untuk biaya harian di ${estimate.cityLabel}.`
                : `Safe-to-Spend (${formatCompactIDR(safeToSpendToday)}) lebih ketat dari rata-rata ${estimate.cityLabel}.`}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: THEME.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    marginBottom: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#E6F4F1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.text,
  },
  subtitle: {
    fontSize: 11,
    color: THEME.textMuted,
    marginTop: 2,
  },
  detectBtn: {
    backgroundColor: THEME.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    minWidth: 78,
    alignItems: 'center',
  },
  detectBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  errorText: {
    fontSize: 11,
    color: THEME.error,
    marginTop: 10,
  },
  detailBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: THEME.surfaceMuted,
  },
  estimateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  estimateLabel: {
    fontSize: 12,
    color: THEME.textMuted,
  },
  estimateVal: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.primary,
  },
  breakdown: {
    fontSize: 11,
    color: THEME.secondary,
    marginBottom: 10,
  },
  compareBadge: {
    padding: 10,
    borderRadius: 10,
  },
  compareText: {
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 16,
  },
});
