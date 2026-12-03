import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { THEME } from '../theme/colors';

interface AppHeaderProps {
  title?: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
}

export function AppHeader({ title = 'SakuPas', subtitle, rightSlot }: AppHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.left}>
        <Image
          source={require('../../assets/icon.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        <View style={styles.textWrap}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      {rightSlot ? <View style={styles.right}>{rightSlot}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: THEME.surface,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  logo: {
    width: 36,
    height: 36,
    borderRadius: 10,
  },
  textWrap: {
    flex: 1,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: THEME.primary,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 11,
    color: THEME.textMuted,
    textTransform: 'capitalize',
    marginTop: 1,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
