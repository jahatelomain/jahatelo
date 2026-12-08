import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated, AccessibilityInfo } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import useTheme from '../hooks/useTheme';

/**
 * Componente que muestra un banner cuando no hay conexión a internet
 */
export default function OfflineIndicator() {
  const { colors } = useTheme();
  const { isOnline } = useNetworkStatus();
  const slideAnim = useRef(new Animated.Value(-60)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => listener?.remove?.();
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      slideAnim.setValue(isOnline ? -60 : 0);
      return;
    }
    if (!isOnline) {
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 50,
        friction: 8,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: -60,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  }, [isOnline, slideAnim, reduceMotion]);

  return (
    <Animated.View
     style={[
     styles.container,
     {
     backgroundColor: colors.dangerSoft,
     transform: [{ translateY: slideAnim }],
     },
     ]}
    >
      <View style={styles.content}>
        <Ionicons name="cloud-offline" size={20} color={colors.white} />
        <Text style={[styles.text, { color: colors.white }]}>Sin conexión - Modo offline</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 9999,
    elevation: 999,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 8,
  },
  text: {
    fontSize: 14,
    fontWeight: '600',
  },
});
