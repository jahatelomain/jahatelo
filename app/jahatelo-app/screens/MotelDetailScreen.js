import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Linking, Dimensions, ScrollView, RefreshControl, Alert } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { fetchMotelBySlug } from '../services/motelsApi';
import { Ionicons } from '@expo/vector-icons';
import { useFavorites } from '../hooks/useFavorites';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  FadeIn,
  FadeInDown,
} from '../utils/reanimatedCompat';
import * as Haptics from 'expo-haptics';
import useTheme from '../hooks/useTheme';
import { getMotelImageSource, hasRemoteMotelImage } from '../utils/mediaSource';
import { normalizeMotelPlan, MOTEL_PLANS } from '../constants/motelPlans';
import PromosTab from './motelDetail/PromosTab';
import DetailsTab from './motelDetail/DetailsTab';
import RoomsTab from './motelDetail/RoomsTab';
import MenuTab from './motelDetail/MenuTab';
import ReviewsTab from './motelDetail/ReviewsTab';
import { trackMotelView, trackPhoneClick, trackWhatsAppClick } from '../services/analyticsService';
import { shareMotel } from '../utils/share';
import MotelHeader from '../components/motelDetail/MotelHeader';
import MotelTabBar from '../components/motelDetail/MotelTabBar';
import AppStateView from '../components/AppStateView';
import LoadingScreen from '../components/LoadingScreen';
import { useOnlineRetry } from '../hooks/useOnlineRetry';
import { fetchUserClubStatus } from '../services/clubApi';
import { LinearGradient } from 'expo-linear-gradient';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function MotelDetailScreen({ route, navigation }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const { motelSlug, motelId } = route.params || {};
  const initialTab = route.params?.initialTab;
  const [motel, setMotel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [mainPhotoError, setMainPhotoError] = useState(false);
  const [activeTab, setActiveTab] = useState(
    initialTab === 'Promos' || initialTab === 'Reseñas' ? initialTab : 'Detalles'
  );
  const [isClubMember, setIsClubMember] = useState(false);
  const sectionOffsets = useRef({});
  const detailScrollRef = useRef(null);
  const { isFavorite, toggleFavorite } = useFavorites();
  const insets = useSafeAreaInsets();

  // Valores animados para favorito
  const heartScale = useSharedValue(1);
  const heartRotation = useSharedValue(0);

  // Priorizar slug, caer a ID si no hay slug
  const identifier = motelSlug || motelId;

  const loadMotel = useCallback(async ({ showLoader = true, forceRefresh = false } = {}) => {
    if (!identifier) {
      setError('No se proporcionó ID o slug del motel');
      setLoading(false);
      return;
    }

    try {
      if (showLoader) setLoading(true);
      setError(null);
      // Usar el detalle cacheado cuando esté disponible evita solicitudes
      // repetidas al volver a abrir un motel. El pull-to-refresh fuerza una
      // actualización explícita.
      const data = await fetchMotelBySlug(identifier, !forceRefresh);
      setMotel(data);

      // Track vista del motel
      if (data?.id) {
        trackMotelView(data.id, 'DETAIL');
      }
    } catch (err) {
      console.error('Error al cargar motel:', err);
      setError(err.message || 'Error al cargar el motel');
    } finally {
      if (showLoader) setLoading(false);
    }
  }, [identifier]);

  useEffect(() => {
    loadMotel();
  }, [loadMotel]);

  // Consultar estado de suscripción al Club (no bloquea la UI)
  useEffect(() => {
    let cancelled = false;
    fetchUserClubStatus().then((status) => {
      if (!cancelled) setIsClubMember(Boolean(status?.isMember));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadMotel({ showLoader: false, forceRefresh: true });
    } finally {
      setRefreshing(false);
    }
  }, [loadMotel]);

  // Retry automático al reconectar a internet
  const handleReconnect = useCallback(() => {
    if (error) loadMotel();
  }, [error, loadMotel]);
  useOnlineRetry(handleReconnect);

  // Handler para llamada telefónica con haptic
  const handleCall = (phoneNumber) => {
    if (!phoneNumber) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    // Track click en teléfono
    if (motel?.id) {
      trackPhoneClick(motel.id, 'DETAIL');
    }

    const url = `tel:${phoneNumber}`;
    Linking.canOpenURL(url)
      .then((supported) => {
        if (supported) {
          return Linking.openURL(url);
        } else {
          console.error('No se puede abrir el marcador telefónico');
        }
      })
      .catch((err) => console.error('Error al intentar llamar:', err));
  };

  // Handler para WhatsApp con haptic
  const handleWhatsApp = (whatsappNumber) => {
    if (!whatsappNumber) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    // Track click en WhatsApp
    if (motel?.id) {
      trackWhatsAppClick(motel.id, 'DETAIL');
    }

    // Remover caracteres no numéricos
    const cleanNumber = whatsappNumber.replace(/\D/g, '');
    const url = `https://wa.me/${cleanNumber}`;
    Linking.canOpenURL(url)
      .then((supported) => {
        if (supported) {
          return Linking.openURL(url);
        } else {
          console.error('No se puede abrir WhatsApp');
        }
      })
      .catch((err) => console.error('Error al abrir WhatsApp:', err));
  };

  // Handler para compartir con haptic
  const handleShare = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    shareMotel(motel);
  };

  // Handler para favorito con animación
  const handleFavoritePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    // Animación del corazón
    heartScale.value = withSpring(1.5, { damping: 10, stiffness: 300 }, () => {
      heartScale.value = withSpring(1.2, { damping: 8 }, () => {
        heartScale.value = withSpring(1, { damping: 10 });
      });
    });

    heartRotation.value = withTiming(360, { duration: 500 }, () => {
      heartRotation.value = 0;
    });

    toggleFavorite(motel);
  };

  // Estilos animados
  const animatedHeartStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: heartScale.value },
      { rotate: `${heartRotation.value}deg` },
    ],
  }));

  const plan = normalizeMotelPlan(motel?.plan);
  const isFreePlan = plan === MOTEL_PLANS.FREE;
  const availableTabs = useMemo(() => [
    { key: 'Detalles', name: 'Detalles', component: DetailsTab },
    ...(!isFreePlan && motel?.promos?.length ? [{ key: 'Promos', name: 'Promos', component: PromosTab }] : []),
    ...(!isFreePlan && motel?.rooms?.length ? [{ key: 'Habitaciones', name: 'Habitaciones', component: RoomsTab }] : []),
    ...(!isFreePlan && motel?.menu?.length ? [{ key: 'Menú', name: 'Menú', component: MenuTab }] : []),
    ...(!isFreePlan ? [{ key: 'Reseñas', name: 'Reseñas', component: ReviewsTab }] : []),
  ], [isFreePlan, motel]);
  const selectedTab = availableTabs.find((tab) => tab.name === activeTab) || availableTabs[0];

  const handleTabPress = useCallback((tabName) => {
    const offset = sectionOffsets.current[tabName];
    if (offset !== undefined) {
      detailScrollRef.current?.scrollTo({ y: Math.max(0, offset - 8), animated: true });
    }
    setActiveTab(tabName);
  }, []);

  const handleSectionsScroll = useCallback((event) => {
    const position = event.nativeEvent.contentOffset.y + 24;
    const visibleTab = availableTabs.reduce((current, tab) => {
      const offset = sectionOffsets.current[tab.name];
      return offset !== undefined && offset <= position ? tab.name : current;
    }, availableTabs[0]?.name);

    if (visibleTab && visibleTab !== activeTab) {
      setActiveTab(visibleTab);
    }
  }, [activeTab, availableTabs]);

  if (loading) {
    return <LoadingScreen message="Cargando motel" />;
  }

  // Mostrar error con botón para reintentar
  if (error || !motel) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <AppStateView
          type="error"
          title="Motel no encontrado"
          message={error || 'No pudimos cargar la información de este motel.'}
          actionLabel="Reintentar"
          onAction={loadMotel}
        />
        <TouchableOpacity
          style={[styles.backButton, { marginTop: SPACING.md }]}
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Volver"
        >
          <Text style={styles.backButtonText}>Volver</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // Obtener foto principal del motel o usar placeholder
  const mainPhoto =
    motel.thumbnail ||
    motel.featuredPhoto ||
    null;
  const mainPhotoUrl =
    typeof mainPhoto === 'string'
      ? mainPhoto
      : mainPhoto?.url || mainPhoto?.photoUrl || null;
  const validMainPhotoUrl = !mainPhotoError && hasRemoteMotelImage(mainPhotoUrl) ? mainPhotoUrl : null;
  const mainPhotoSource = getMotelImageSource(validMainPhotoUrl);
  const isPlaceholder = !validMainPhotoUrl;

  const photoHeight = 240 + insets.top;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Galería de fotos con indicador */}
      <Animated.View
        entering={FadeIn.duration(400)}
        style={[styles.photoContainer, { height: photoHeight, marginTop: -insets.top }]}
      >
        <Image
          source={mainPhotoSource}
          style={[
            styles.motelPhoto,
            { height: photoHeight },
            isPlaceholder && styles.placeholderImage,
          ]}
          resizeMode="cover"
          onError={() => setMainPhotoError(true)}
        />

        {/* Badges informativos */}
        <View style={[styles.badgesContainer, { top: insets.top + 70 }]}>
          {motel.hasPromo && (
            <View style={styles.promoBadge}>
              <Ionicons name="pricetag" size={10} color={colors.white} />
              <Text style={styles.badgeText}>PROMO</Text>
            </View>
          )}
          {plan === MOTEL_PLANS.DIAMOND && (
            <View style={styles.platinumBadge}>
              <Ionicons name="diamond" size={10} color={colors.white} />
              <Text style={styles.badgeText}>DIAMOND</Text>
            </View>
          )}
          {plan === MOTEL_PLANS.GOLD && (
            <View style={styles.premiumBadge}>
              <Ionicons name="star" size={10} color={colors.white} />
              <Text style={styles.badgeText}>GOLD</Text>
            </View>
          )}
        </View>

        {/* Controles superiores (back + favorito) */}
        <View style={[styles.photoOverlay, { paddingTop: insets.top + 12 }]}>
          <Animated.View entering={FadeInDown.delay(150).duration(400)}>
            <TouchableOpacity
              style={styles.backIconButton}
              onPress={() => navigation.goBack()}
            >
              <Ionicons name="arrow-back" size={19} color={colors.white} />
            </TouchableOpacity>
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(250).duration(400)}>
            <View style={styles.headerActions}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Reportar información incorrecta"
                style={styles.favoriteIconButton}
                onPress={() => navigation.navigate('ReportMotel', { motelId: motel.id, motelName: motel.nombre })}
                activeOpacity={0.7}
              >
                <Ionicons name="warning-outline" size={21} color={colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={isFavorite(motel.id) ? 'Quitar de favoritos' : 'Agregar a favoritos'}
                style={styles.favoriteIconButton}
                onPress={handleFavoritePress}
                activeOpacity={0.7}
              >
                <Animated.View style={animatedHeartStyle}>
                  <Ionicons
                    name={isFavorite(motel.id) ? 'heart' : 'heart-outline'}
                    size={21}
                    color={colors.primary}
                  />
                </Animated.View>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      </Animated.View>

      <MotelHeader
        motel={motel}
        onCall={handleCall}
        onWhatsApp={handleWhatsApp}
        onShare={handleShare}
      />

      {/* Banner Jahatelo Club + botón dual */}
      {!!motel.clubBenefitSummary && (
        <LinearGradient
          colors={['#b5547a', '#d4849f']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.clubBanner}
        >
          <View style={styles.clubBannerContent}>
            <Ionicons name="ribbon" size={16} color="#FFFFFF" />
            <Text style={styles.clubBannerText} numberOfLines={2}>
              {motel.clubBenefitSummary}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.clubButton}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={isClubMember ? 'Generar código de beneficio' : 'Suscribirme al Club'}
            onPress={async () => {
              if (isClubMember) {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                try {
                  const location = await new Promise((resolve, reject) => {
                    navigator.geolocation.getCurrentPosition(resolve, reject, {
                      enableHighAccuracy: true, timeout: 10000, maximumAge: 60000,
                    });
                  });
                  const { latitude, longitude } = location.coords;
                  const motelLat = motel.latitude || motel.lat;
                  const motelLng = motel.longitude || motel.lng;
                  if (!motelLat || !motelLng) {
                    Alert.alert('Ubicación no disponible', 'Este motel aún no tiene coordenadas registradas.');
                    return;
                  }
                  const R = 6371000;
                  const dLat = (motelLat - latitude) * Math.PI / 180;
                  const dLng = (motelLng - longitude) * Math.PI / 180;
                  const a = Math.sin(dLat/2)**2 + Math.cos(latitude*Math.PI/180) * Math.cos(motelLat*Math.PI/180) * Math.sin(dLng/2)**2;
                  const distance = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
                  if (distance > 200) {
                    Alert.alert('Demasiado lejos', `Debés estar en el motel para generar el código. Estás a ${Math.round(distance)}m.`);
                    return;
                  }
                  // Geolocalización verificada <200m — navegar a generación de código
                  navigation.navigate('ClubGenerateCode', { motelId: motel.id, lat: latitude, lng: longitude, motelName: motel.name, benefitSummary: motel.clubBenefitSummary });
                } catch (err) {
                  Alert.alert('Error de ubicación', 'No se pudo obtener tu ubicación. Verificá los permisos de GPS.');
                }
              } else {
                navigation.navigate('ClubSubscription');
              }
            }}
          >
            <Text style={styles.clubButtonText}>
              {isClubMember ? 'Generar código' : 'Suscribirme al Club'}
            </Text>
          </TouchableOpacity>
        </LinearGradient>
      )}

      {/* Tabs controladas: evita reinicios del pager nativo en iOS/Fabric. */}
      <View style={styles.tabsContainer}>
        <MotelTabBar
          tabs={availableTabs}
          activeTab={selectedTab.name}
          onTabPress={handleTabPress}
        />
        <ScrollView
            ref={detailScrollRef}
            style={styles.tabContent}
            contentContainerStyle={styles.sectionsContent}
            showsVerticalScrollIndicator={false}
            onScroll={handleSectionsScroll}
            scrollEventThrottle={16}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[colors.primary]} />}
          >
          {availableTabs.map((tab) => {
            const TabComponent = tab.component;
            return (
              <View
                key={tab.key}
                onLayout={(event) => {
                  sectionOffsets.current[tab.name] = event.nativeEvent.layout.y;
                }}
                style={styles.sectionContainer}
              >
                {tab.name === 'Detalles' && !!motel.description && (
                  <Text style={[styles.slogan, isFreePlan && styles.freeSlogan]}>{motel.description}</Text>
                )}
                <Text style={styles.sectionHeading}>{tab.name.toUpperCase()}</Text>
                <TabComponent
                  route={{ params: { motel } }}
                  navigation={navigation}
                  embedded
                />
              </View>
            );
          })}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const getStyles = (colors) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.card,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: colors.textLight,
  },
  photoContainer: {
    position: 'relative',
    width: '100%',
    height: 240,
    overflow: 'hidden',
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  motelPhoto: {
    width: SCREEN_WIDTH,
    height: 240,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  placeholderImage: {
    opacity: 0.5,
  },
  badgesContainer: {
    position: 'absolute',
    right: 16,
    gap: 8,
  },
  promoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
    elevation: 4,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
  premiumBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.warning,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
    elevation: 4,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
  platinumBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.info,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
    elevation: 5,
    shadowColor: colors.info,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
  },
  badgeText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  backIconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  favoriteIconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  photoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  tabsContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  tabContent: {
    flex: 1,
    backgroundColor: colors.background,
  },
  sectionsContent: {
    paddingBottom: 32,
  },
  sectionContainer: {
    backgroundColor: colors.background,
  },
  sectionHeading: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.8,
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 4,
  },
  slogan: {
    color: colors.textLight,
    fontSize: 16,
    fontStyle: 'italic',
    lineHeight: 23,
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 2,
  },
  freeSlogan: {
    opacity: 0.45,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.textBrandDark,
    marginTop: 16,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 16,
    color: colors.textMuted,
    textAlign: 'center',
    marginBottom: 24,
  },
  retryButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 24,
    marginBottom: 12,
  },
  retryButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.white,
  },
  backButton: {
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 24,
  },
  backButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textBrandDark,
  },
  clubBanner: {
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  clubBannerContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clubBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
    lineHeight: 18,
  },
  clubButton: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  clubButtonText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#b5547a',
    letterSpacing: 0.2,
  },
});
