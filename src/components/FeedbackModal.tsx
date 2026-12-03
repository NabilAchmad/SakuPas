import { Feather } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import { Animated, Modal, StyleSheet, Text, View } from 'react-native';
import { THEME } from '../theme/colors';
import { ScalePressable } from './AnimatedViews';

export interface FeedbackState {
  visible: boolean;
  type: 'success' | 'error' | 'info';
  title: string;
  message: string;
}

interface FeedbackModalProps {
  state: FeedbackState;
  onClose: () => void;
}

const CONFIG = {
  success: {
    icon: 'check' as const,
    bg: THEME.successBg,
    color: THEME.success,
    btnBg: THEME.primary,
  },
  error: {
    icon: 'alert-circle' as const,
    bg: THEME.errorBg,
    color: THEME.error,
    btnBg: THEME.error,
  },
  info: {
    icon: 'info' as const,
    bg: '#E6F4F1',
    color: THEME.primary,
    btnBg: THEME.primary,
  },
};

export function FeedbackModal({ state, onClose }: FeedbackModalProps) {
  const scale = useRef(new Animated.Value(0.85)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (state.visible) {
      scale.setValue(0.85);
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
  }, [state.visible, scale, opacity]);

  const cfg = CONFIG[state.type];

  return (
    <Modal visible={state.visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View style={[styles.card, { opacity, transform: [{ scale }] }]}>
          <View style={[styles.iconCircle, { backgroundColor: cfg.bg }]}>
            <Feather name={cfg.icon} size={26} color={cfg.color} />
          </View>
          <Text style={styles.title}>{state.title}</Text>
          <Text style={styles.message}>{state.message}</Text>
          <ScalePressable style={[styles.btn, { backgroundColor: cfg.btnBg }]} onPress={onClose}>
            <Text style={styles.btnText}>Oke, Mengerti</Text>
          </ScalePressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 10,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: THEME.text,
    textAlign: 'center',
    marginBottom: 6,
  },
  message: {
    fontSize: 13,
    color: THEME.textMuted,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 18,
  },
  btn: {
    width: '100%',
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
  },
  btnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
});
