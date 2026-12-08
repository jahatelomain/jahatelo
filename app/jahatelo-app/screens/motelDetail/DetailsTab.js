import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Pressable, Linking, Modal, RefreshControl } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { formatPrice } from '../../services/motelsApi';
import { getAmenityIconConfig } from '../../constants/amenityIcons';
import { COLORS, STATUS_COLORS } from '../../constants/theme';
import useTheme from '../../hooks/useTheme';
import { PRICE_UPDATING_MESSAGE } from '../../constants/motelPrices';
import { normalizeMotelPlan, MOTEL_PLANS } from '../../constants/motelPlans';
import { getGoogleMapsExternalUrl } from '../../utils/googleMaps';
import { trackMapClick } from '../../services/analyticsService';

export default function DetailsTab({ route, refreshing, onRefresh, embedded = false }) {
 const { colors } = useTheme();
 const { motel } = route.params || {};
  const [showAmenitiesSheet, setShowAmenitiesSheet] = useState(false);
  const isFreePlan = normalizeMotelPlan(motel?.plan) === MOTEL_PLANS.FREE;

  if (!motel) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>No se pudo cargar la información del motel</Text>
      </View>
    );
  }

  const mapsUrl = getGoogleMapsExternalUrl(motel.mapUrl, motel.location);
  const handleOpenMaps = () => {
    if (mapsUrl) {
      if (motel.id) trackMapClick(motel.id, 'DETAIL');
      Linking.openURL(mapsUrl).catch(err => console.error('Error al abrir Google Maps:', err));
    }
  };

  const hasLocation = Boolean(mapsUrl);
  const locationLabel = [motel.address, motel.ciudad || motel.city]
    .filter(Boolean)
    .join(', ');

  const amenitiesList = (Array.isArray(motel.amenities) ? motel.amenities : [])
    .filter(Boolean)
    .map((amenity) => (typeof amenity === 'string' ? { name: amenity } : amenity))
    .filter((amenity) => amenity?.name);

  const handleAmenitiesPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowAmenitiesSheet(true);
  };

  const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

  const formatScheduleTime = (time) => {
    if (!time) return '';
    // time can be "HH:MM:SS" or "HH:MM"
    return time.slice(0, 5);
  };

  const Container = embedded ? View : ScrollView;

  return (
    <Container
      style={embedded ? [styles.content, isFreePlan && styles.freeContent] : [styles.container, isFreePlan && styles.freeContent]}
      {...(!embedded && {
        contentContainerStyle: styles.content,
        refreshControl: <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} colors={[COLORS.primary]} />,
      })}
    >
      {/* Información básica */}
      <View style={styles.section}>
        {!!locationLabel && (
          <View style={styles.infoRow}>
            <Ionicons name="navigate-outline" size={16} color="#666" />
            <Text style={styles.infoText}>{locationLabel}</Text>
          </View>
        )}

        {!!motel.rating && (
          <View style={styles.infoRow}>
            <Ionicons name="star" size={16} color="#FFD700" />
            <Text style={styles.infoText}>
              {typeof motel.rating === 'number' ? motel.rating.toFixed(1) : motel.rating}
            </Text>
          </View>
        )}

        {motel.precioDesde > 0 ? (
          <View style={styles.priceContainer}>
            <Text style={styles.priceLabel}>Desde</Text>
            <Text style={styles.price}>{formatPrice(motel.precioDesde)}</Text>
          </View>
        ) : (
          <Text style={styles.priceUpdating}>{PRICE_UPDATING_MESSAGE}</Text>
        )}
      </View>

      {/* Botón Google Maps */}
      <Pressable
        style={({ pressed }) => [
          styles.mapsButton,
          !hasLocation && styles.mapsButtonDisabled,
          pressed && hasLocation && styles.mapsButtonPressed,
        ]}
        onPress={handleOpenMaps}
        disabled={!hasLocation}
      >
        <Ionicons name="map-outline" size={19} color={hasLocation ? "#FFFFFF" : "#999"} />
        <Text style={[styles.mapsButtonText, !hasLocation && styles.mapsButtonTextDisabled]}>
          {hasLocation ? 'Ver ubicación en Google Maps' : 'Ubicación no disponible'}
        </Text>
      </Pressable>

      {/* Horarios */}
      {motel.schedules && motel.schedules.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Horarios</Text>
          {motel.schedules.map((schedule) => (
            <View key={schedule.dayOfWeek} style={styles.scheduleRow}>
              <Text style={styles.scheduleDay}>{DAY_NAMES[schedule.dayOfWeek]}</Text>
              <Text style={styles.scheduleTime}>
                {schedule.isClosed
                  ? 'Cerrado'
                  : schedule.is24Hours
                    ? 'Abierto 24h'
                    : `${formatScheduleTime(schedule.openTime)} - ${formatScheduleTime(schedule.closeTime)}`}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Amenities generales */}
      {amenitiesList.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Amenities</Text>
          <View style={styles.amenitiesGrid}>
            {amenitiesList.map((amenityData, index) => {
              const iconConfig = getAmenityIconConfig(amenityData.icon);
              return (
                <TouchableOpacity
                  key={index}
                  style={styles.amenityCircle}
                  onPress={handleAmenitiesPress}
                  activeOpacity={0.7}
                >
                  {iconConfig ? (
                    <MaterialCommunityIcons
                      name={iconConfig.name}
                      size={22}
                      color={COLORS.primary}
                    />
                  ) : (
                    <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      <Modal
        visible={showAmenitiesSheet}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowAmenitiesSheet(false)}
      >
        <View style={styles.sheetContainer}>
          <TouchableOpacity
            style={styles.sheetBackdrop}
            activeOpacity={1}
            onPress={() => setShowAmenitiesSheet(false)}
          />
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Amenities</Text>
              <TouchableOpacity
                onPress={() => setShowAmenitiesSheet(false)}
                style={styles.sheetCloseButton}
              >
                <Ionicons name="close" size={20} color={COLORS.text} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {amenitiesList.map((amenityData, index) => {
                const iconConfig = getAmenityIconConfig(amenityData.icon);
                return (
                  <View key={`${amenityData.name}-${index}`} style={styles.sheetRow}>
                    <View style={styles.sheetIcon}>
                      {iconConfig ? (
                        <MaterialCommunityIcons
                          name={iconConfig.name}
                          size={20}
                          color={COLORS.primary}
                        />
                      ) : (
                        <Ionicons name="checkmark-circle" size={20} color={COLORS.primary} />
                      )}
                    </View>
                    <Text style={styles.sheetRowText}>{amenityData.name}</Text>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </Container>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    padding: 16,
  },
  freeContent: {
    opacity: 0.45,
  },
  section: {
    marginBottom: 24,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  infoText: {
    fontSize: 14,
    color: '#333',
    marginLeft: 10,
  },
  priceContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 8,
  },
  priceLabel: {
    fontSize: 14,
    color: '#666',
    marginRight: 8,
  },
  price: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  priceUpdating: {
    marginTop: 8,
    color: COLORS.textLight,
    fontSize: 15,
    fontWeight: '600',
  },
  mapsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#007AFF',
    padding: 14,
    borderRadius: 12,
    marginBottom: 24,
  },
  mapsButtonDisabled: {
    backgroundColor: '#E0E0E0',
  },
  mapsButtonPressed: {
    opacity: 0.7,
  },
  mapsButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: 10,
  },
  mapsButtonTextDisabled: {
    color: '#999',
  },
  sectionTitle: {
   fontSize: 14,
   fontWeight: 'bold',
   color: colors.textBrandDark,
   marginBottom: 12,
   },
   scheduleRow: {
   flexDirection: 'row',
   justifyContent: 'space-between',
   paddingVertical: 6,
   borderBottomWidth: 1,
   borderBottomColor: colors.divider,
   },
   scheduleDay: {
   fontSize: 14,
   color: colors.text,
   fontWeight: '500',
   },
   scheduleTime: {
   fontSize: 14,
   color: colors.textLight,
   },
   amenitiesGrid: {
   flexDirection: 'row',
   flexWrap: 'wrap',
   gap: 12,
   backgroundColor: colors.surfaceMuted,
   padding: 16,
   borderRadius: 12,
   },
   amenityCircle: {
   width: 46,
   height: 46,
   borderRadius: 23,
   backgroundColor: colors.primaryTint,
   alignItems: 'center',
   justifyContent: 'center',
   },
   actionButton: {
   flexDirection: 'row',
   alignItems: 'center',
   justifyContent: 'center',
   backgroundColor: colors.textBrandDark,
   padding: 16,
   borderRadius: 12,
   marginBottom: 12,
   },
   whatsappButton: {
   backgroundColor: STATUS_COLORS.whatsapp,
   },
   actionButtonText: {
   fontSize: 14,
   fontWeight: 'bold',
   color: colors.white,
   marginLeft: 12,
   },
  sheetContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetBackdrop: {
   ...StyleSheet.absoluteFillObject,
   backgroundColor: colors.overlay,
   },
  sheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '70%',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
    marginBottom: 8,
  },
  sheetTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  sheetCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.card,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  sheetIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  sheetRowText: {
    fontSize: 14,
    color: COLORS.text,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  errorText: {
    fontSize: 16,
    color: '#666',
  },
});
