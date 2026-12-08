import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import useTheme from '../hooks/useTheme';

export default function ClubGenerateCodeScreen({ navigation, route }) {
 const { colors } = useTheme();
 const styles = getStyles(colors);
 const { motelName, benefitSummary } = route.params || {};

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
 <Text style={styles.headerTitle}>Generar código</Text>
 <View style={{ width: 40 }} />
 </View>

 <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
 {/* Geo Status */}
 <View style={styles.geoStatus}>
 <View style={styles.geoIcon}>
 <Ionicons name="location" size={20} color="#FFFFFF" />
 </View>
 <View style={styles.geoTextWrap}>
 <Text style={styles.geoTitle}>✓ Ubicación verificada</Text>
 <Text style={styles.geoSubtitle}>Estás dentro del rango del motel</Text>
 </View>
 </View>

 {/* Motel Info */}
 <View style={styles.motelInfo}>
 <Text style={styles.motelName}>{motelName || 'Motel'}</Text>
 {!!benefitSummary && <Text style={styles.motelBenefit}>★ {benefitSummary}</Text>}
 </View>

 {/* Steps */}
 <View style={styles.steps}>
 <View style={styles.step}>
 <View style={[styles.stepNum, styles.stepDone]}>
 <Ionicons name="checkmark" size={14} color="#FFFFFF" />
 </View>
 <Text style={styles.stepText}>Ubicación verificada (&lt;200m)</Text>
 </View>
 <View style={styles.step}>
 <View style={[styles.stepNum, styles.stepDone]}>
 <Ionicons name="checkmark" size={14} color="#FFFFFF" />
 </View>
 <Text style={styles.stepText}>Suscripción Club activa</Text>
 </View>
 <View style={styles.step}>
 <View style={[styles.stepNum, styles.stepPending]}>
 <Text style={styles.stepPendingText}>3</Text>
 </View>
 <Text style={styles.stepTextMuted}>Generar código de descuento</Text>
 </View>
 </View>

 {/* Code Placeholder */}
 <View style={styles.codeSection}>
 <View style={styles.codePlaceholder}>
 <Ionicons name="lock-closed" size={40} color="#e8e4ee" />
 <Text style={styles.codePlaceholderText}>El código aparecerá aquí</Text>
 </View>
 </View>

 {/* Coming Soon Banner */}
 <View style={styles.comingSoonBanner}>
 <Text style={styles.comingSoonTitle}>⏳ Próximamente</Text>
 <Text style={styles.comingSoonDesc}>
 La generación de códigos se habilitará cuando el primer motel active su acuerdo Club desde el panel administrativo.
 </Text>
 </View>

 {/* CTA */}
 <View style={styles.ctaSection}>
 <TouchableOpacity style={styles.ctaDisabled} disabled activeOpacity={1}>
 <Text style={styles.ctaDisabledText}>⏳ Próximamente</Text>
 </TouchableOpacity>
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
 geoStatus: {
 marginHorizontal: 16,
 marginTop: 20,
 backgroundColor: 'rgba(0,184,148,0.08)',
 borderWidth: 1,
 borderColor: 'rgba(0,184,148,0.3)',
 borderRadius: 14,
 padding: 14,
 flexDirection: 'row',
 alignItems: 'center',
 gap: 12,
 },
 geoIcon: {
 width: 40,
 height: 40,
 borderRadius: 20,
 backgroundColor: '#00b894',
 alignItems: 'center',
 justifyContent: 'center',
 },
 geoTextWrap: { flex: 1 },
 geoTitle: { fontSize: 14, fontWeight: '700', color: '#00b894' },
 geoSubtitle: { fontSize: 11, color: colors.textLight || '#6a5e6e', marginTop: 2 },
 motelInfo: { marginHorizontal: 16, marginTop: 20, alignItems: 'center' },
 motelName: { fontSize: 20, fontWeight: '800', color: colors.text },
 motelBenefit: { fontSize: 13, fontWeight: '700', color: '#b5547a', marginTop: 4 },
 steps: { marginHorizontal: 16, marginTop: 24 },
 step: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
 stepNum: {
 width: 28,
 height: 28,
 borderRadius: 14,
 alignItems: 'center',
 justifyContent: 'center',
 },
 stepDone: { backgroundColor: '#00b894' },
 stepPending: { backgroundColor: '#e8e4ee' },
 stepPendingText: { fontSize: 12, fontWeight: '800', color: '#9b93b8' },
 stepText: { fontSize: 13, fontWeight: '600', color: colors.text },
 stepTextMuted: { fontSize: 13, fontWeight: '600', color: colors.textLight || '#6a5e6e' },
 codeSection: { marginHorizontal: 16, marginTop: 32, alignItems: 'center' },
 codePlaceholder: {
 width: '100%',
 padding: 28,
 borderWidth: 3,
 borderColor: '#e8e4ee',
 borderStyle: 'dashed',
 borderRadius: 20,
 alignItems: 'center',
 gap: 12,
 },
 codePlaceholderText: { fontSize: 14, fontWeight: '600', color: colors.textLight || '#6a5e6e' },
 comingSoonBanner: {
 marginHorizontal: 16,
 marginTop: 24,
 backgroundColor: '#FFF3CD',
 borderWidth: 1,
 borderColor: '#FFEAA7',
 borderRadius: 14,
 padding: 16,
 alignItems: 'center',
 },
 comingSoonTitle: { fontSize: 14, fontWeight: '800', color: '#856404', marginBottom: 6 },
 comingSoonDesc: { fontSize: 12, color: '#856404', lineHeight: 18, textAlign: 'center', opacity: 0.85 },
 ctaSection: { paddingHorizontal: 16, paddingTop: 24 },
 ctaDisabled: {
 backgroundColor: '#e8e4ee',
 borderRadius: 16,
 paddingVertical: 18,
 alignItems: 'center',
 },
 ctaDisabledText: { fontSize: 17, fontWeight: '800', color: '#9b93b8', letterSpacing: 0.3 },
 });