import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import useTheme from '../hooks/useTheme';

const BENEFITS = [
  { icon: 'pricetag', title: 'Hasta 50% OFF', desc: 'Descuentos permanentes en consumo total en moteles seleccionados.' },
  { icon: 'gift', title: 'Premios exclusivos', desc: 'Bebidas de cortesía, upgrades de habitación y regalos sorpresa.' },
  { icon: 'flash', title: 'Acceso anticipado', desc: 'Enterate primero de nuevas promos y moteles recién sumados.' },
  { icon: 'star', title: 'Badge Club', desc: 'Identificación exclusiva en tu perfil y en cada motel que visites.' },
];

export default function ClubSubscriptionScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Volver"
        >
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Jahatelo Club</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <View style={styles.hero}>
          <Ionicons name="star" size={48} color="#FFFFFF" />
          <Text style={styles.heroTitle}>Jahatelo Club</Text>
          <Text style={styles.heroSubtitle}>
            Descuentos exclusivos en los mejores moteles de Paraguay
          </Text>
        </View>

        {/* Price Card */}
        <View style={styles.priceCard}>
          <View style={styles.comingSoonBadge}>
            <Text style={styles.comingSoonText}>⏳ PRÓXIMAMENTE</Text>
          </View>
          <Text style={styles.priceLabel}>SUSCRIPCIÓN MENSUAL</Text>
          <Text style={styles.priceValue}>Gs. 25.000</Text>
          <Text style={styles.pricePeriod}>por mes · Cancelá cuando quieras</Text>
        </View>

        {/* Benefits */}
        <View style={styles.benefitsSection}>
          <Text style={styles.sectionLabel}>TUS BENEFICIOS</Text>
          {BENEFITS.map((b) => (
            <View key={b.title} style={styles.benefitItem}>
              <View style={styles.benefitIcon}>
                <Ionicons name={b.icon} size={22} color="#b5547a" />
              </View>
              <View style={styles.benefitContent}>
                <View style={styles.benefitTitleRow}>
                  <Text style={styles.benefitTitle}>{b.title}</Text>
                  <View style={styles.soonTag}>
                    <Text style={styles.soonTagText}>PRÓXIMAMENTE</Text>
                  </View>
                </View>
                <Text style={styles.benefitDesc}>{b.desc}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* CTA */}
        <View style={styles.ctaSection}>
          <TouchableOpacity style={styles.ctaDisabled} disabled activeOpacity={1}>
            <Text style={styles.ctaDisabledText}>⏳ Próximamente</Text>
          </TouchableOpacity>
          <Text style={styles.ctaNote}>
            El sistema de pagos se habilitará próximamente.{'\n'}
            Mientras tanto, explorá los moteles que se están sumando al programa.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const getStyles = (colors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border || '#f0eef6',
    },
    backBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.surfaceMuted || '#f0eef6',
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
    scrollContent: { paddingBottom: 40 },
    hero: {
      background: 'linear-gradient(135deg, #b5547a, #d4849f)',
      paddingVertical: 36,
      paddingHorizontal: 24,
      alignItems: 'center',
      backgroundColor: '#b5547a',
    },
    heroTitle: {
      fontSize: 28,
      fontWeight: '800',
      color: '#FFFFFF',
      marginTop: 12,
      letterSpacing: -0.5,
    },
    heroSubtitle: {
      fontSize: 14,
      color: 'rgba(255,255,255,0.9)',
      textAlign: 'center',
      marginTop: 8,
      lineHeight: 20,
    },
    priceCard: {
      marginHorizontal: 16,
      marginTop: -24,
      backgroundColor: colors.card || '#FFFFFF',
      borderWidth: 2,
      borderColor: '#b5547a',
      borderRadius: 20,
      padding: 28,
      alignItems: 'center',
      position: 'relative',
      overflow: 'hidden',
    },
    comingSoonBadge: {
      position: 'absolute',
      top: 0,
      right: 0,
      backgroundColor: '#FFF3CD',
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderBottomLeftRadius: 12,
    },
    comingSoonText: { fontSize: 10, fontWeight: '800', color: '#856404', letterSpacing: 0.5 },
    priceLabel: {
      fontSize: 12,
      color: colors.textLight || '#6a5e6e',
      textTransform: 'uppercase',
      letterSpacing: 1.2,
      fontWeight: '700',
      marginBottom: 4,
    },
    priceValue: { fontSize: 38, fontWeight: '800', color: '#b5547a' },
    pricePeriod: { fontSize: 14, color: colors.textLight || '#6a5e6e', marginTop: 4 },
    benefitsSection: { paddingHorizontal: 20, paddingTop: 28 },
    sectionLabel: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.textLight || '#6a5e6e',
      textTransform: 'uppercase',
      letterSpacing: 1.2,
      marginBottom: 18,
    },
    benefitItem: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 14,
      marginBottom: 18,
    },
    benefitIcon: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: 'rgba(181,84,122,0.12)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    benefitContent: { flex: 1 },
    benefitTitleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
    benefitTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
    soonTag: {
      backgroundColor: '#FFF3CD',
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 5,
    },
    soonTagText: { fontSize: 9, fontWeight: '800', color: '#856404', letterSpacing: 0.3 },
    benefitDesc: { fontSize: 12, color: colors.textLight || '#6a5e6e', lineHeight: 18 },
    ctaSection: { paddingHorizontal: 20, paddingTop: 12 },
    ctaDisabled: {
      backgroundColor: '#e8e4ee',
      borderRadius: 16,
      paddingVertical: 18,
      alignItems: 'center',
    },
    ctaDisabledText: { fontSize: 17, fontWeight: '800', color: '#9b93b8', letterSpacing: 0.3 },
    ctaNote: {
      textAlign: 'center',
      fontSize: 12,
      color: colors.textLight || '#6a5e6e',
      marginTop: 14,
      lineHeight: 18,
    },
  });