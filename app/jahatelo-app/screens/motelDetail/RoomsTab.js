import React, { useState, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { formatPrice } from '../../services/motelsApi';
import { getAmenityIconConfig } from '../../constants/amenityIcons';
import { COLORS, PLAN_COLORS } from '../../constants/theme';
import useTheme from '../../hooks/useTheme';
import { PRICE_UPDATING_MESSAGE } from '../../constants/motelPrices';
import * as Haptics from 'expo-haptics';
import { shareRoom } from '../../utils/share';
import RoomPhotoGallery from '../../components/motelDetail/RoomPhotoGallery';

// Duraciones a mostrar en el desglose de precios
const DURATIONS = [
  { key: 'price1h',    label: '1h' },
  { key: 'price1_5h',  label: '1.5h' },
  { key: 'price2h',    label: '2h' },
  { key: 'price3h',    label: '3h' },
  { key: 'price12h',   label: '12h' },
  { key: 'price24h',   label: '24h' },
  { key: 'priceNight', label: 'Dormida' },
];

/**
 * Retorna true si una habitación tiene precios diferentes entre semana y fin de semana.
 */
function hasDayVariation(dayRates) {
  if (!dayRates || dayRates.length < 2) return false;
  const weekday = dayRates.find((d) => d.dayGroup === 'WEEKDAY');
  const weekend = dayRates.find((d) => d.dayGroup === 'WEEKEND');
  if (!weekday || !weekend) return false;
  return DURATIONS.some(
    ({ key }) => weekday[key] != null && weekend[key] != null && weekday[key] !== weekend[key]
  );
}

/** Lista de precios por duración para un bloque general. */
function PriceRow({ prices }) {
  const entries = DURATIONS.filter(({ key }) => prices[key] != null && prices[key] > 0);
  if (entries.length === 0) return null;
  return (
    <View style={styles.priceList}>
      {entries.map(({ key, label }) => (
        <View key={key} style={styles.priceListRow}>
          <Text style={styles.priceListLabel}>{label}</Text>
          <Text style={styles.priceListValue}>{formatPrice(prices[key])}</Text>
        </View>
      ))}
    </View>
  );
}

const WEEKDAY_ORDER = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const WEEKDAY_LABELS = { MONDAY: 'Lun', TUESDAY: 'Mar', WEDNESDAY: 'Mié', THURSDAY: 'Jue', FRIDAY: 'Vie', SATURDAY: 'Sáb', SUNDAY: 'Dom' };
const DURATION_LABELS = { H1: '1h', H1_5: '1.5h', H2: '2h', H3: '3h', H12: '12h', H24: '24h', NIGHT: 'Dormida' };

function formatWeekdaySelection(weekdays) {
  const orderedDays = [...weekdays].sort((first, second) => WEEKDAY_ORDER.indexOf(first) - WEEKDAY_ORDER.indexOf(second));
  if (orderedDays.length === WEEKDAY_ORDER.length) return 'Todos los días';

  const indexes = orderedDays.map((day) => WEEKDAY_ORDER.indexOf(day));
  const isConsecutive = indexes.every((index, position) => position === 0 || index === indexes[position - 1] + 1);
  if (orderedDays.length > 1 && isConsecutive) {
    return `${WEEKDAY_LABELS[orderedDays[0]]}–${WEEKDAY_LABELS[orderedDays[orderedDays.length - 1]]}`;
  }

  return orderedDays.map((day) => WEEKDAY_LABELS[day] || day).join(' · ');
}

function SpecificDayRates({ rates }) {
  if (!Array.isArray(rates) || rates.length === 0) return null;
  const grouped = rates.reduce((items, rate) => {
    const key = `${rate.duration}:${rate.price}`;
    if (!items[key]) items[key] = { ...rate, weekdays: [] };
    items[key].weekdays.push(rate.weekday);
    return items;
  }, {});
  const sortedRates = Object.values(grouped).map((rate) => ({
    ...rate,
    weekdays: rate.weekdays.sort((first, second) => WEEKDAY_ORDER.indexOf(first) - WEEKDAY_ORDER.indexOf(second)),
  })).sort((first, second) => WEEKDAY_ORDER.indexOf(first.weekdays[0]) - WEEKDAY_ORDER.indexOf(second.weekdays[0]));
  return (
    <View style={styles.specificRates}>
      <Text style={styles.specificRatesTitle}>Tarifas según día</Text>
      {sortedRates.map((rate) => (
        <View key={`${rate.duration}-${rate.price}`} style={styles.specificRateRow}>
          <View style={styles.specificRateContext}>
            <Ionicons name="calendar-outline" size={14} color={COLORS.primary} />
            <View>
              <Text style={styles.specificRateDays}>{formatWeekdaySelection(rate.weekdays)}</Text>
              <Text style={styles.specificRateDuration}>{DURATION_LABELS[rate.duration] || rate.duration}</Text>
            </View>
          </View>
          <Text style={styles.specificRateValue}>{formatPrice(rate.price)}</Text>
        </View>
      ))}
    </View>
  );
}

function RoomCard({ room, motel, onPhotoGestureStart, onPhotoGestureEnd }) {
  const [showTooltip, setShowTooltip] = useState(false);
  const tooltipTimer = useRef(null);

  const handleAmenityLongPress = useCallback(() => {
    if (tooltipTimer.current) clearTimeout(tooltipTimer.current);
    setShowTooltip(true);
    tooltipTimer.current = setTimeout(() => setShowTooltip(false), 6000);
  }, []);

  const handleShare = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    shareRoom(motel, room);
  }, [motel, room]);

  const amenities = (Array.isArray(room.amenities) ? room.amenities : []).filter(Boolean);

  const amenitiesWithIcon = amenities
    .map((a) => {
      const data = typeof a === 'string' ? { name: a } : a;
      return { name: data.name, iconConfig: getAmenityIconConfig(data.icon) };
    })
    .filter((a) => a.name && a.iconConfig);

  const allNames = amenities
    .map((a) => (typeof a === 'string' ? a : a?.name))
    .filter(Boolean)
    .join(' · ');

  const dayRates = room.dayRates || [];
  const hasDiff = hasDayVariation(dayRates);
  const weekdayRates = dayRates.find((d) => d.dayGroup === 'WEEKDAY');
  const weekendRates = dayRates.find((d) => d.dayGroup === 'WEEKEND');

  // Determinar si hay precios desglosados que mostrar
  const currentPrices = room.prices || {};
  const hasSpecificDayRates = Array.isArray(room.weekdayRates) && room.weekdayRates.length > 0;
  const hasPriceBreakdown =
    DURATIONS.some(({ key }) => currentPrices[key] != null && currentPrices[key] > 0);

  return (
    <View style={styles.roomCard}>
      <View style={styles.roomHeader}>
        <Text style={styles.roomName}>{room.name}</Text>
        <TouchableOpacity
          style={styles.shareButton}
          onPress={handleShare}
          activeOpacity={0.7}
        >
          <Ionicons name="share-social-outline" size={20} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      {room.description && (
        <Text style={styles.roomDescription}>{room.description}</Text>
      )}

      {/* Fotos de la habitación */}
      <RoomPhotoGallery
        photos={room.photos || []}
        roomName={room.name}
        onHorizontalGestureStart={onPhotoGestureStart}
        onHorizontalGestureEnd={onPhotoGestureEnd}
      />

      {/* Precios */}
      {!hasSpecificDayRates && (hasDiff ? (
        // Modo con variación por día de semana
        <View style={styles.dayRatesContainer}>
          {weekdayRates && (
            <View style={styles.dayRateBlock}>
              <View style={styles.dayRateBadge}>
                <Ionicons name="calendar-outline" size={12} color={COLORS.primary} />
                <Text style={styles.dayRateBadgeText}>Entre semana</Text>
              </View>
              <PriceRow prices={weekdayRates} />
            </View>
          )}
          {weekendRates && (
            <View style={[styles.dayRateBlock, { marginTop: 10 }]}>
              <View style={[styles.dayRateBadge, styles.dayRateBadgeWeekend]}>
                <Ionicons name="sunny-outline" size={12} color="#D97706" />
                <Text style={[styles.dayRateBadgeText, { color: '#D97706' }]}>Fin de semana</Text>
              </View>
              <PriceRow prices={weekendRates} />
            </View>
          )}
        </View>
      ) : hasPriceBreakdown ? (
        // Modo precios simples desglosados por duración
        <View style={styles.dayRatesContainer}>
          <PriceRow prices={currentPrices} />
        </View>
      ) : (
        // Sin tarifas configuradas
        <View style={styles.roomPriceRow}>
          <Text style={styles.roomPrice}>{PRICE_UPDATING_MESSAGE}</Text>
        </View>
      ))}
      <SpecificDayRates rates={room.weekdayRates} />

      {/* Amenities */}
      {amenitiesWithIcon.length > 0 && (
        <View style={styles.amenitiesSection}>
          <View style={styles.amenitiesRow}>
            {amenitiesWithIcon.map((amenity, index) => (
              <TouchableOpacity
                key={index}
                style={styles.amenityCircle}
                onLongPress={handleAmenityLongPress}
                delayLongPress={400}
                activeOpacity={0.75}
              >
                <MaterialCommunityIcons
                  name={amenity.iconConfig.name}
                  size={18}
                  color={COLORS.primary}
                />
              </TouchableOpacity>
            ))}
          </View>

          {showTooltip && (
            <Text style={styles.tooltipText}>{allNames}</Text>
          )}
        </View>
      )}
    </View>
  );
}

export default function RoomsTab({
  route,
  onChildHorizontalGestureStart,
  onChildHorizontalGestureEnd,
  refreshing,
  onRefresh,
  embedded = false,
}) {
  const { colors } = useTheme();
  const { motel } = route.params || {};

  if (!motel || !motel.rooms || motel.rooms.length === 0) {
    const EmptyContainer = embedded ? View : ScrollView;
    return (
      <EmptyContainer
        style={embedded ? styles.emptyContainer : undefined}
        {...(!embedded && {
          contentContainerStyle: styles.emptyContainer,
          refreshControl: <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} colors={[COLORS.primary]} />,
        })}
      >
        <Text style={styles.emptyText}>No hay habitaciones disponibles</Text>
      </EmptyContainer>
    );
  }

  const Container = embedded ? View : ScrollView;
  return (
    <Container
      style={embedded ? styles.content : styles.container}
      {...(!embedded && {
        contentContainerStyle: styles.content,
        refreshControl: <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} colors={[COLORS.primary]} />,
      })}
    >
      {motel.rooms.map((room) => (
        <RoomCard
          key={room.id}
          room={room}
          motel={motel}
          onPhotoGestureStart={onChildHorizontalGestureStart}
          onPhotoGestureEnd={onChildHorizontalGestureEnd}
        />
      ))}
    </Container>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.card,
  },
  content: {
    padding: 16,
  },
  roomCard: {
    backgroundColor: colors.surfaceSubtle,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.borderMuted,
  },
  roomHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  roomName: {
    flex: 1,
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.textBrandDark,
  },
  shareButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primaryTint,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  roomDescription: {
    fontSize: 14,
    color: colors.textLight,
    marginBottom: 12,
    lineHeight: 20,
  },
  roomPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 12,
    marginBottom: 12,
  },
  roomPriceLabel: {
   fontSize: 14,
   color: colors.textLight,
   },
  roomPrice: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginHorizontal: 6,
  },
  // Precios por duración
  dayRatesContainer: {
    marginTop: 12,
    marginBottom: 8,
  },
  dayRateBlock: {
    gap: 6,
  },
  dayRateBadge: {
   flexDirection: 'row',
   alignItems: 'center',
   gap: 4,
   alignSelf: 'flex-start',
   backgroundColor: colors.primaryTint,
   paddingHorizontal: 8,
   paddingVertical: 3,
   borderRadius: 999,
   marginBottom: 4,
   },
   dayRateBadgeWeekend: {
   backgroundColor: `${PLAN_COLORS.goldDark}14`,
   },
  dayRateBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.primary,
  },
  priceList: {
    gap: 7,
  },
  priceListRow: {
   flexDirection: 'row',
   alignItems: 'center',
   justifyContent: 'space-between',
   gap: 10,
   backgroundColor: colors.purpleSurface,
   borderRadius: 10,
   paddingHorizontal: 12,
   paddingVertical: 9,
   },
   priceListLabel: {
   fontSize: 12,
   fontWeight: '700',
   color: colors.purpleText,
   },
  priceListValue: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.primary,
  },
  specificRates: { marginTop: 12, gap: 7, borderTopWidth: 1, borderTopColor: colors.purpleBorder, paddingTop: 12 },
  specificRatesTitle: { fontSize: 12, fontWeight: '700', color: colors.purpleMedium, marginBottom: 1 },
  specificRateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, backgroundColor: colors.purpleSurface, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 },
  specificRateContext: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  specificRateDays: { fontSize: 12, fontWeight: '700', color: colors.purpleText },
  specificRateDuration: { marginTop: 1, fontSize: 11, color: colors.purpleMuted },
  specificRateValue: { fontSize: 14, fontWeight: '800', color: COLORS.primary },
  // Amenities
  amenitiesSection: {
    marginTop: 8,
    marginBottom: 4,
  },
  amenitiesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  amenityCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tooltipText: {
    marginTop: 8,
    fontSize: 12,
    color: colors.grayDark,
    fontStyle: 'italic',
    lineHeight: 18,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  emptyText: {
    fontSize: 16,
    color: colors.textLight,
  },
});
