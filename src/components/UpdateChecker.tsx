import { Feather } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { THEME } from '../theme/colors';
import { ScalePressable } from './AnimatedViews';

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

  if (!release) return null;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={() => setVisible(false)}>
      <View style={styles.overlay}>
        <Animated.View style={[styles.card, { opacity, transform: [{ scale }] }]}>
          <View style={styles.iconCircle}>
            <Feather name="download-cloud" size={26} color={THEME.primary} />
          </View>
          <Text style={styles.title}>Update Tersedia ({release.version})</Text>
          <Text style={styles.notes}>{release.notes}</Text>

          <ScalePressable
            style={styles.downloadBtn}
            onPress={() => {
              Linking.openURL(release.downloadUrl).catch(() => {});
              setVisible(false);
            }}
          >
            <Feather name="download" size={16} color="#FFFFFF" />
            <Text style={styles.downloadText}>Download Update APK</Text>
          </ScalePressable>

          <Pressable style={styles.laterBtn} onPress={() => setVisible(false)}>
            <Text style={styles.laterText}>Nanti Saja</Text>
          </Pressable>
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
  laterBtn: {
    paddingVertical: 8,
  },
  laterText: {
    color: THEME.textMuted,
    fontWeight: '600',
    fontSize: 13,
  },
});
