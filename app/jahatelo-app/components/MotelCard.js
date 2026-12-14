import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Pressable, AccessibilityInfo } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  interpolate,
  withRepeat,
  withSpring,
  withTiming,
} from '../utils/reanimatedCompat';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { formatPrice, formatDistance } from '../services/motelsApi';
import { useFavorites } from '../hooks/useFavorites';
import { getAmenityIconConfig } from '../constants/amenityIcons';
import { COLORS, PLAN_COLORS } from '../constants/theme';
import { PRICE_UPDATING_MESSAGE } from '../constants/motelPrices';
import { getMotelPlanGlowTone, hasMotelPlanGlow, isMotelPlanMuted, normalizeMotelPlan, MOTEL_PLANS } from '../constants/motelPlans';
import { trackFavoriteAdd, trackFavoriteRemove } from '../services/analyticsService';
import MotelLogoTile from './MotelLogoTile';

function MotelCardComponent({ motel, onPress, showFavoriteAction = true }) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (!cancelled) setReduceMotion(enabled);
    });
    return () => { cancelled = true; };
  }, []);

  // Derivadas de motel con null safety — deben estar antes de los hooks
  const isMuted = isMotelPlanMuted(motel?.plan);
  const isDiamond = hasMotelPlanGlow(motel?.plan);
  const glowTone = getMotelPlanGlowTone(motel?.plan);
  const glowColors = glowTone === 'gold'
    ? [PLAN_COLORS.gold, PLAN_COLORS.goldLight, PLAN_COLORS.goldDark, PLAN_COLORS.goldSoft]
    : [PLAN_COLORS.diamond, PLAN_COLORS.diamondLight, PLAN_COLORS.diamondDark, PLAN_COLORS.diamondSoft];
  const plan = normalizeMotelPlan(motel?.plan);

  // Valores animados para la card
  const scale = useSharedValue(1);
  const elevation = useSharedValue(3);

  // Valores animados para el corazón
  const heartScale = useSharedValue(1);
  const heartRotation = useSharedValue(0);

  // Valor animado para badge PROMO
  const promoBadgeScale = useSharedValue(1);
  const diamondShimmer = useSharedValue(-1);

  // Todos los useAnimatedStyle ANTES del early return
  const animatedCardStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: scale.value }],
      elevation: elevation.value,
      shadowOpacity: elevation.value === 3 ? 0.1 : 0.05,
    };
  });

  const animatedHeartStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { scale: heartScale.value },
        { rotate: `${heartRotation.value}deg` },
      ],
    };
  });

  const animatedPromoBadgeStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: promoBadgeScale.value }],
    };
  });

  const animatedShimmerStyle = useAnimatedStyle(() => {
    const translateX = interpolate(diamondShimmer.value, [-1, 1], [-60, 60]);
    return {
      opacity: isDiamond ? 0.18 : 0,
      transform: [{ translateX }, { rotate: '20deg' }],
    };
  });

  useEffect(() => {
    if (!isDiamond) return;
    diamondShimmer.value = withRepeat(withTiming(1, { duration: 2600 }), -1, false);
  }, [diamondShimmer, isDiamond]);

  // Early return después de todos los hooks
  if (!motel) return null;

  const hasDayPriceVariation =
    motel.precioDesdeSemana > 0 &&
    motel.precioDesdeFinDeSemana > 0 &&
    motel.precioDesdeSemana !== motel.precioDesdeFinDeSemana;

  const handleFavoritePress = (e) => {
    // Prevenir que se dispare el onPress de la card
    e.stopPropagation();

    // Haptic feedback
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    // Animación del corazón (desactivada si reduceMotion)
    if (!reduceMotion) {
      heartScale.value = withSpring(1.5, { damping: 10, stiffness: 300 }, () => {
        heartScale.value = withSpring(1.2, { damping: 8 }, () => {
          heartScale.value = withSpring(1, { damping: 10 });
        });
      });

      heartRotation.value = withTiming(360, { duration: 500 }, () => {
        heartRotation.value = 0;
      });
    }

    const wasFavorite = isFavorite(motel.id);
    toggleFavorite(motel);

    // Track analytics
    if (wasFavorite) {
      trackFavoriteRemove(motel.id, 'LIST');
    } else {
      trackFavoriteAdd(motel.id, 'LIST');
    }
  };

  const handlePress = () => {
    // El detalle realiza su propia carga. Prefetchearlo al mismo tiempo que la
    // navegación duplicaba la solicitud y consumía innecesariamente la cuota.
    onPress?.();
  };

  const handlePressIn = () => {
    // Haptic feedback ligero
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (reduceMotion) return;

    scale.value = withSpring(0.98, {
      damping: 15,
      stiffness: 300,
    });
    elevation.value = withTiming(1, { duration: 150 });
  };

  const handlePressOut = () => {
    if (reduceMotion) return;

    scale.value = withSpring(1, {
      damping: 12,
      stiffness: 200,
    });
    elevation.value = withTiming(3, { duration: 200 });
  };

  const cardBody = (
    <Animated.View style={[styles.card, animatedCardStyle, isMuted && styles.disabledCard, isDiamond && styles.cardNoMargin]}>
      <View style={styles.cardContentRow}>
        {motel.logoUrl && (
          <View style={styles.logoWrapper}>
            <MotelLogoTile uri={motel.logoUrl} />
            {/* Tags integrados en el logo para ahorrar espacio */}
            {motel.tienePromo && (
              <View style={styles.promoCornerTag}>
                <Text style={styles.promoCornerText}>PROMO</Text>
              </View>
            )}
            {isDiamond && (
              <View style={styles.diamondCornerTag}>
                <Text style={styles.diamondCornerText}>DIAMOND</Text>
              </View>
            )}
            {isGold && (
              <View style={styles.goldCornerTag}>
                <Text style={styles.goldCornerText}>GOLD</Text>
              </View>
            )}
            {!!motel.clubBenefitSummary && (
              <View style={styles.clubCornerTag}>
                <Text style={styles.clubCornerText}>Club</Text>
              </View>
            )}
          </View>
        )}

        <View style={styles.cardInfo}>
          {/* Header con nombre y favorito */}
          <View style={styles.cardHeader}>
            <View style={styles.headerLeft}>
              <View style={styles.headerText}>
                <Text style={styles.motelName} numberOfLines={1}>{motel.nombre}</Text>
                <Text style={styles.location} numberOfLines={1}>
                  <Ionicons name="location-outline" size={12} color="#888" /> {motel.ciudad || 'Sin ciudad'}
                </Text>
              </View>
            </View>
            <View style={styles.headerActions}>
              {showFavoriteAction && <TouchableOpacity
                onPress={handleFavoritePress}
                style={styles.actionButton}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={isFavorite(motel.id) ? `Quitar ${motel.nombre} de favoritos` : `Agregar ${motel.nombre} a favoritos`}
              >
                <Animated.View style={animatedHeartStyle}>
                  <Ionicons
                    name={isFavorite(motel.id) ? 'heart' : 'heart-outline'}
                    size={20}
                    color={COLORS.primary}
                  />
                </Animated.View>
              </TouchableOpacity>}
            </View>
          </View>

          {/* Fila inferior: precio y distancia inline */}
          <View style={styles.bottomRow}>
            <View style={styles.priceContainer}>
          {motel.precioDesde > 0 ? (
            hasDayPriceVariation ? (
              <Text style={styles.dayPriceSummary} numberOfLines={1}>
                <Text style={styles.dayPriceLabel}>S–J </Text>{formatPrice(motel.precioDesdeSemana)}
                <Text style={styles.dayPriceSeparator}> · </Text>
                <Text style={styles.dayPriceLabel}>V–S </Text>{formatPrice(motel.precioDesdeFinDeSemana)}
              </Text>
            ) : (
              <View style={styles.priceRow}>
                <Text style={styles.pricePrefix}>Desde</Text>
                <Text style={styles.price}>{formatPrice(motel.precioDesde)}</Text>
              </View>
            )
          ) : (
            <Text style={styles.priceUpdating} numberOfLines={2}>{PRICE_UPDATING_MESSAGE}</Text>
          )}
            </View>

            <View style={styles.rightInfo}>
              {/* Distancia como badge pequeño al lado del precio */}
              {motel.distanciaKm && (
                <View style={styles.kmBadge}>
                  <Ionicons name="navigate" size={10} color="#6b7280" />
                  <Text style={styles.kmText}>{formatDistance(motel.distanciaKm)}</Text>
                </View>
              )}
            </View>
          </View>
        </View>
      </View>

      {/* Barra inferior Club cuando hay beneficio */}
      {!!motel.clubBenefitSummary && !motel.logoUrl && (
        <LinearGradient
          colors={['#b5547a', '#d4849f']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.clubBottomBar}
        >
          <Text style={styles.clubBottomText} numberOfLines={1}>
            {motel.clubBenefitSummary}
          </Text>
        </LinearGradient>
      )}
    </Animated.View>
  );

  return (
    <Pressable
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      accessibilityRole="button"
      accessibilityLabel={`${motel.nombre}, ${motel.ciudad || 'sin ciudad'}`}
      accessibilityHint="Abre los detalles del motel"
    >
      {isDiamond ? (
        <LinearGradient
          colors={glowColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.diamondFrame}
        >
          <Animated.View pointerEvents="none" style={[styles.diamondShimmer, animatedShimmerStyle]}>
            <LinearGradient
              colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.6)', 'rgba(255,255,255,0)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.diamondShimmerGradient}
            />
          </Animated.View>
          <View style={styles.diamondFrameInner}>{cardBody}</View>
        </LinearGradient>
      ) : (
        cardBody
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 2,
  },
  cardNoMargin: {
    marginBottom: 0,
  },
  diamondFrame: {
    padding: 2,
    borderRadius: 18,
    marginBottom: 10,
    // LinearGradient no respeta el radio exterior en iOS si el contenido
    // animado puede dibujarse fuera del contenedor.
    overflow: 'hidden',
  },
  diamondFrameInner: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  diamondShimmer: {
    position: 'absolute',
    top: -8,
    bottom: -8,
    left: -60,
    right: -60,
  },
  diamondShimmerGradient: {
    width: 120,
    height: '100%',
  },
  disabledCard: {
    opacity: 0.4,
    backgroundColor: '#F5F5F5',
  },
  cardContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardInfo: {
    flex: 1,
    minWidth: 0,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  headerLeft: {
    flex: 1,
    marginRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
  },
  headerText: {
    flex: 1,
  },
  motelName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2A0038',
    marginBottom: 2,
  },
  location: {
    fontSize: 12,
    color: '#888',
    lineHeight: 16,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  actionButton: {
    padding: 2,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  priceContainer: {
    flex: 0,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  pricePrefix: {
    fontSize: 12,
    fontWeight: '600',
    color: '#777',
  },
  price: {
    fontSize: 17,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginBottom: 2,
  },
  priceUpdating: {
    color: COLORS.textLight,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  dayPriceSummary: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
    maxWidth: 205,
    marginBottom: 2,
  },
  dayPriceLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#777',
  },
  dayPriceSeparator: {
    color: '#A855F7',
  },
  distance: {
    fontSize: 11,
    color: '#999',
  },
  rightInfo: {
    flex: 1,
    alignItems: 'flex-end',
  },
  badgesRow: {
    flexDirection: 'row',
    gap: 4,
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  promoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFD700',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 2,
  },
  promoText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#2A0038',
    letterSpacing: 0.3,
  },
  premiumBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F59E0B',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 2,
  },
  premiumText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  platinumBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#7DD3FC',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 2,
    shadowColor: '#7DD3FC',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 3,
    elevation: 3,
  },
  platinumText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  ratingBadge: {
    backgroundColor: '#F5F5F5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  ratingText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#333',
  },
  amenityCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(139, 92, 246, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrapper: {
    position: 'relative',
    flexShrink: 0,
  },
  clubCornerTag: {
    position: 'absolute',
    top: -6,
    left: -6,
    backgroundColor: '#b5547a',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    transform: [{ rotate: '-45deg' }],
    zIndex: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 3,
  },
  clubCornerText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  promoCornerTag: {
    position: 'absolute',
    top: -4,
    left: -4,
    backgroundColor: '#fbbf24',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    zIndex: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 3,
  },
  promoCornerText: {
    fontSize: 8,
    fontWeight: '800',
    color: '#78350f',
    letterSpacing: 0.3,
  },
  diamondCornerTag: {
    position: 'absolute',
    top: -4,
    left: -4,
    backgroundColor: '#0ea5e9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    zIndex: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 3,
  },
  diamondCornerText: {
    fontSize: 8,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  goldCornerTag: {
    position: 'absolute',
    top: -4,
    left: -4,
    backgroundColor: '#f59e0b',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    zIndex: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 3,
  },
  goldCornerText: {
    fontSize: 8,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  kmBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  kmText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#4b5563',
  },
  clubBottomBar: {
    marginTop: 10,
    marginHorizontal: -12,
    marginBottom: -12,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
  },
  clubBottomText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
});

const MotelCard = React.memo(MotelCardComponent);
export default MotelCard;
