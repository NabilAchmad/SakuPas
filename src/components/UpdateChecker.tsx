import { Feather } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Linking from 'expo-linking';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { THEME } from '../theme/colors';
import { AnimatedProgressBar, ScalePressable } from './AnimatedViews';

const GITHUB_REPO = 'NabilAchmad/SakuPas';

interface ReleaseInfo {
  version: string;
  notes: string;
  downloadUrl: string;
}

function isNewerVersion(latest: string, current: string): boolean {
  const clean = (v: string) =>
    v
      .replace(/^v/i, '')
      .split('.')
      .map((n) => parseInt(n, 10) || 0);
  const a = clean(latest);
  const b = clean(current);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x > y) return true;
    if (x < y) return false;
  }
  return false;
}

export function UpdateChecker() {
  const [release, setRelease] = useState<ReleaseInfo | null>(null);
  const [visible, setVisible] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [errorText, setErrorText] = useState<string | null>(null);

  const scale = useRef(new Animated.Value(0.88)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let active = true;
    const currentVersion =
      Constants.expoConfig?.version ?? Constants.nativeAppVersion ?? '1.0.0';

    (async () => {
      try {
        const res = await fetch(
          `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`,
          { headers: { Accept: 'application/vnd.github+json' } }
        );
        if (!res.ok) return;
        const data = await res.json();
        const tagName: string = data?.tag_name ?? '';
        if (!tagName || !isNewerVersion(tagName, currentVersion)) return;

        const assets: Array<{ name?: string; browser_download_url?: string }> =
          Array.isArray(data?.assets) ? data.assets : [];
        const apkAsset = assets.find((a) => a.name?.toLowerCase().endsWith('.apk'));
        const downloadUrl =
          apkAsset?.browser_download_url ?? data?.html_url ?? '';
        if (!downloadUrl || !active) return;

        setRelease({
          version: tagName,
          notes: (data?.body ?? 'Perbaikan dan peningkatan fitur terbaru.').slice(0, 180),
          downloadUrl,
        });
        setVisible(true);
      } catch {
        // Silent fail when offline or no releases published yet
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (visible) {
      scale.setValue(0.88);
      opacity.setValue(0);
      Animated.parallel([
        Animated.spring(scale, {
          toValue: 1,
          speed: 22,
          bounciness: 8,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, scale, opacity]);

  const handleInAppUpdate = async () => {
    if (!release) return;
    if (Platform.OS !== 'android' || !release.downloadUrl.toLowerCase().endsWith('.apk')) {
      Linking.openURL(release.downloadUrl).catch(() => {});
      setVisible(false);
      return;
    }

    setDownloading(true);
    setProgressPct(0);
    setErrorText(null);

    try {
      const destUri = `${FileSystem.cacheDirectory}SakuPas-${release.version}.apk`;
      const downloadResumable = FileSystem.createDownloadResumable(
        release.downloadUrl,
        destUri,
        {},
        (prog) => {
          if (prog.totalBytesExpectedToWrite > 0) {
            const pct = Math.round(
              (prog.totalBytesWritten / prog.totalBytesExpectedToWrite) * 100
            );
            setProgressPct(pct);
          }
        }
      );

      const res = await downloadResumable.downloadAsync();
      if (!res?.uri) {
        throw new Error('Unduhan tidak selesai.');
      }

      const contentUri = await FileSystem.getContentUriAsync(res.uri);
      await IntentLauncher.startActivityAsync('android.intent.action.INSTALL_PACKAGE', {
        data: contentUri,
        flags: 1,
        type: 'application/vnd.android.package-archive',
      });
      setVisible(false);
    } catch {
      setErrorText('Gagal install langsung. Membuka lewat browser...');
      Linking.openURL(release.downloadUrl).catch(() => {});
    } finally {
      setDownloading(false);
    }
  };

  if (!release) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={() => {
        if (!downloading) setVisible(false);
      }}
    >
      <View style={styles.overlay}>
        <Animated.View style={[styles.card, { opacity, transform: [{ scale }] }]}>
          <View style={styles.iconCircle}>
            <Feather name="download-cloud" size={26} color={THEME.primary} />
          </View>
          <Text style={styles.title}>Update Tersedia ({release.version})</Text>
          <Text style={styles.notes}>{release.notes}</Text>

          {downloading ? (
            <View style={styles.progressBox}>
              <AnimatedProgressBar
                percentage={progressPct}
                color={THEME.primary}
                trackColor={THEME.surfaceMuted}
              />
              <Text style={styles.progressLabel}>Mengunduh update... {progressPct}%</Text>
            </View>
          ) : (
            <ScalePressable style={styles.downloadBtn} onPress={handleInAppUpdate}>
              <Feather name="download" size={16} color="#FFFFFF" />
              <Text style={styles.downloadText}>Update Sekarang</Text>
            </ScalePressable>
          )}

          {errorText && <Text style={styles.errorText}>{errorText}</Text>}

          {!downloading && (
            <Pressable style={styles.laterBtn} onPress={() => setVisible(false)}>
              <Text style={styles.laterText}>Nanti Saja</Text>
            </Pressable>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: THEME.surface,
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#E6F4F1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: THEME.text,
    textAlign: 'center',
    marginBottom: 8,
  },
  notes: {
    fontSize: 13,
    color: THEME.textMuted,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 18,
  },
  progressBox: {
    width: '100%',
    gap: 8,
    marginBottom: 8,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.primary,
    textAlign: 'center',
  },
  downloadBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: THEME.primary,
    paddingVertical: 13,
    borderRadius: 14,
    marginBottom: 8,
  },
  downloadText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  errorText: {
    fontSize: 11,
    color: THEME.error,
    textAlign: 'center',
    marginBottom: 6,
  },
  laterBtn: {
    paddingVertical: 8,
  },
  laterText: {
    color: THEME.textMuted,
    fontWeight: '600',
    fontSize: 13,
  },
});
