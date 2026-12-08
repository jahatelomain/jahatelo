import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, TOUCH_TARGET } from '../constants/theme';
import useTheme from '../hooks/useTheme';

export default function LegalScreen({ route, navigation }) {
  const { colors } = useTheme();
  const { title = 'Información legal', content = 'Contenido no disponible.' } = route.params || {};

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.surfaceMuted }]} edges={['top']}>
      {/* Header with back button */}
      <View style={[styles.header, { backgroundColor: colors.white, borderBottomColor: colors.borderMuted }]}>
        <TouchableOpacity
         style={styles.backButton}
         onPress={() => navigation.goBack()}
         activeOpacity={0.7}
         accessibilityRole="button"
         accessibilityLabel="Volver"
         >
          <Ionicons name="arrow-back" size={24} color={colors.textBrandDark} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textBrandDark }]} numberOfLines={1}>{title}</Text>
        <View style={styles.placeholder} />
      </View>

      {/* Content */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.contentContainer, { backgroundColor: colors.white, shadowColor: COLORS.shadow, shadowOpacity: 0.1, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 }]}>
          <Text style={[styles.contentTitle, { color: colors.textBrandDark }]}>{title}</Text>
          <Text style={[styles.contentText, { color: colors.text }]}>{content}</Text>
        </View>

        {/* Footer info */}
        <View style={styles.footer}>
          <Ionicons name="mail-outline" size={16} color={colors.textDisabled} />
          <Text style={[styles.footerText, { color: colors.textDisabled }]}>
            Para consultas: info@jahatelo.com
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backButton: {
   width: TOUCH_TARGET,
   height: TOUCH_TARGET,
   borderRadius: TOUCH_TARGET / 2,
   justifyContent: 'center',
   alignItems: 'center',
   },
  headerTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 8,
  },
  placeholder: {
    width: 32,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  contentContainer: {
    borderRadius: 12,
    padding: 20,
    marginBottom: 24,
  },
  contentTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  contentText: {
    fontSize: 15,
    lineHeight: 24,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    gap: 8,
  },
  footerText: {
    fontSize: 13,
  },
});
