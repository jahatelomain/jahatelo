import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { SlideInUp } from '../../utils/reanimatedCompat';
import { COLORS, STATUS_COLORS, TOUCH_TARGET } from '../../constants/theme';
import useTheme from '../../hooks/useTheme';

export default function MotelHeader({ motel, onCall, onWhatsApp, onShare }) {
  const { colors } = useTheme();
  const phone = motel.contact?.phone;
  const whatsapp = motel.contact?.whatsapp;

  return (
    <Animated.View entering={SlideInUp.delay(100).duration(500).springify()} style={styles.header}>
      <View style={styles.headerInfo}>
        <Text style={styles.motelName} numberOfLines={1}>{motel.nombre}</Text>
        <Text style={styles.motelLocation} numberOfLines={1}>{motel.ciudad}</Text>
      </View>

      <View style={styles.contactButtons}>
        <TouchableOpacity
          style={[styles.contactButton, !phone && styles.contactButtonDisabled]}
          onPress={phone ? () => onCall(phone) : undefined}
          activeOpacity={0.7}
          disabled={!phone}
          accessibilityRole="button"
          accessibilityLabel={phone ? "Llamar al motel" : "Teléfono no disponible"}
        >
          <Ionicons
            name="call"
            size={16}
            color={phone ? colors.primary : colors.muted}
          />
        </TouchableOpacity>

        {whatsapp ? (
          <TouchableOpacity
            style={styles.contactButton}
            onPress={() => onWhatsApp(whatsapp)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Contactar por WhatsApp"
          >
            <Ionicons name="logo-whatsapp" size={16} color={STATUS_COLORS.whatsapp} />
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          style={styles.contactButton}
          onPress={onShare}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Compartir motel"
        >
          <Ionicons name="share-social-outline" size={16} color={colors.primary} />
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderMuted,
  },
  headerInfo: {
    flex: 1,
  },
  motelName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.textBrandDark,
  },
  motelLocation: {
    fontSize: 13,
    color: COLORS.textLight,
    marginTop: 2,
  },
  contactButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  contactButton: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: TOUCH_TARGET / 2,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactButtonDisabled: {
    backgroundColor: COLORS.borderMuted,
  },
});
