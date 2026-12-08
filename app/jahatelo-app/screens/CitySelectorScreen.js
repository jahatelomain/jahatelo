import React, { useMemo, useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Animated as RNAnimated,
  RefreshControl,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import Animated, {
  FadeIn,
  SlideInLeft,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withRepeat,
  withSequence,
  cancelAnimation,
} from '../utils/reanimatedCompat';
import * as Haptics from 'expo-haptics';
import { COLORS } from '../constants/theme';
import { fetchCities, fetchMotels, searchAndFilterMotels } from '../services/motelsApi';
import { useAdvertisements } from '../hooks/useAdvertisements';
import { useOnlineRetry } from '../hooks/useOnlineRetry';
import { mixAdvertisements } from '../utils/mixAdvertisements';
import { calculateDistance } from '../utils/location';
import AdDetailModal from '../components/AdDetailModal';
import MotelCard from '../components/MotelCard';

// En iOS la transición de navegación tarda más y las entering animations
// comenzaban detrás de ella. Esta espera hace visible la misma secuencia que
// Android sin ralentizar el escalonado entre tarjetas.
const CITY_ENTRY_BASE_DELAY = Platform.OS === 'ios' ? 350 : 0;
const cityEntryDelay = (index) => CITY_ENTRY_BASE_DELAY + index * 90;
const CITY_LOCATION_TIMEOUT_MS = 8000;

const normalizeCityName = (value) => {
  return (value || '').toString().trim().toLowerCase();
};

const getNumericCoordinate = (...values) => {
  for (const value of values) {
    if (value === null || value === undefined || value === '') continue;
    const numericValue = Number(value);
    if (Number.isFinite(numericValue)) return numericValue;
  }
  return null;
};

const getMotelCoordinates = (motel) => {
  const latitude = getNumericCoordinate(
    motel?.latitude,
    motel?.lat,
    motel?.location?.latitude,
    motel?.location?.lat
  );
  const longitude = getNumericCoordinate(
    motel?.longitude,
    motel?.lng,
    motel?.lon,
    motel?.location?.longitude,
    motel?.location?.lng
  );

  if (latitude === null || longitude === null) return null;
  return { latitude, longitude };
};

const withTimeout = (promise, timeoutMs) => (
  Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('LOCATION_TIMEOUT')), timeoutMs)),
  ])
);

// Las entering animations de Reanimated pueden finalizar durante la transición
// de navegación o ser omitidas por la virtualización de FlatList en iOS. Esta
// animación controlada comienza después de montar cada fila y conserva el mismo
// efecto escalonado en ambas plataformas.
const useCityEntryStyle = (index) => {
  const progress = useRef(new RNAnimated.Value(0)).current;

  useEffect(() => {
    progress.setValue(0);
    const animation = RNAnimated.timing(progress, {
      toValue: 1,
      duration: 450,
      delay: cityEntryDelay(index),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [index, progress]);

  return {
    opacity: progress,
    transform: [{
      translateX: progress.interpolate({
        inputRange: [0, 1],
        outputRange: [28, 0],
      }),
    }],
  };
};

// Componente de city card animada
const AnimatedCityCard = ({ item, index, onPress }) => {
  const scale = useSharedValue(1);
  const entryStyle = useCityEntryStyle(index);

  const handlePressIn = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    scale.value = withSpring(0.96, { damping: 15, stiffness: 400 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 12, stiffness: 300 });
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <RNAnimated.View
      key={`city-entry-${item.id || item.name}-${index}`}
      style={entryStyle}
    >
      <TouchableOpacity
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          onPress(item);
        }}
        activeOpacity={1}
      >
        <Animated.View style={[styles.cityCard, animatedStyle]}>
          <View style={styles.iconContainer}>
            <Ionicons name="location" size={28} color={COLORS.primary} />
          </View>
          <View style={styles.cityInfo}>
            <Text style={styles.cityName}>{item.name}</Text>
            <Text style={styles.cityCount}>
              {item.count} {item.count === 1 ? 'motel' : 'moteles'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
        </Animated.View>
      </TouchableOpacity>
    </RNAnimated.View>
  );
};

const AnimatedCityAdCard = ({ item, index, onPress }) => {
  const entryStyle = useCityEntryStyle(index);

  return (
    <RNAnimated.View
      key={`city-ad-entry-${item.id}-${index}`}
      style={entryStyle}
    >
      <TouchableOpacity
        onPress={() => onPress(item)}
        activeOpacity={1}
      >
        <Animated.View style={[styles.cityCard, styles.adCityCard]}>
          <View style={[styles.iconContainer, styles.adIconContainer]}>
            <Ionicons name="megaphone" size={26} color="#D97706" />
          </View>
          <View style={styles.cityInfo}>
            <View style={styles.adBadge}>
              <Text style={styles.adBadgeText}>PUBLICIDAD</Text>
            </View>
            <Text style={[styles.cityName, styles.adTitle]} numberOfLines={1}>{item.title}</Text>
            {item.advertiser ? (
              <Text style={[styles.cityCount, styles.adSubtitle]} numberOfLines={1}>{item.advertiser}</Text>
            ) : null}
          </View>
          <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
        </Animated.View>
      </TouchableOpacity>
    </RNAnimated.View>
  );
};

// Empty state animado
const AnimatedEmptyState = () => {
  const iconScale = useSharedValue(1);
  const iconRotation = useSharedValue(0);

  useEffect(() => {
    iconScale.value = withRepeat(
      withSequence(
        withTiming(1.15, { duration: 1500 }),
        withTiming(1, { duration: 1500 })
      ),
      -1,
      false
    );

    iconRotation.value = withRepeat(
      withSequence(
        withTiming(-10, { duration: 1000 }),
        withTiming(10, { duration: 2000 }),
        withTiming(0, { duration: 1000 })
      ),
      -1,
      false
    );
    return () => {
      cancelAnimation(iconScale);
      cancelAnimation(iconRotation);
    };
  }, [iconRotation, iconScale]);

  const animatedIconStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: iconScale.value },
      { rotate: `${iconRotation.value}deg` },
    ],
  }));

  return (
    <View style={styles.emptyContainer}>
      <Animated.View style={animatedIconStyle}>
        <Ionicons name="earth-outline" size={64} color={COLORS.muted} />
      </Animated.View>
      <Text style={styles.emptyText}>No hay ciudades disponibles</Text>
    </View>
  );
};

const CityCardSkeleton = ({ index }) => {
  const entryStyle = useCityEntryStyle(index);

  return (
    <RNAnimated.View style={entryStyle}>
      <View style={styles.cityCardSkeleton}>
        <View style={styles.iconSkeleton} />
        <View style={styles.textSkeleton}>
          <View style={styles.lineSkeleton} />
          <View style={styles.lineSkeletonShort} />
        </View>
      </View>
    </RNAnimated.View>
  );
};

export default function CitySelectorScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const { motels = [] } = route.params || {};
  const mode = route?.params?.mode || 'motels';
  const useProvidedMotels = route?.params?.useProvidedMotels || mode === 'promos';
  const [cities, setCities] = useState([]);

  // Resiliencia offline: reintentar carga al volver a tener conexión
  useOnlineRetry(() => {
    loadCities({ initial: false });
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [selectedAd, setSelectedAd] = useState(null);
  const [showAdDetailModal, setShowAdDetailModal] = useState(false);
  const [expandedCity, setExpandedCity] = useState(null);
  const [motelsByCity, setMotelsByCity] = useState({});
  const [cityDistanceMotels, setCityDistanceMotels] = useState(motels);
  const [loadingCity, setLoadingCity] = useState(null);
  const [userLocation, setUserLocation] = useState(null);
  const [locationStatus, setLocationStatus] = useState('idle');
  const { ads: listAds, loading: adsLoading, trackAdEvent } = useAdvertisements('LIST_INLINE');

  const loadUserLocation = useCallback(async () => {
    let resolvedWithRecentLocation = false;
    setLocationStatus('loading');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationStatus('denied');
        return;
      }

      const recentLocation = await Location.getLastKnownPositionAsync({
        maxAge: 5 * 60 * 1000,
        requiredAccuracy: 3000,
      });

      if (recentLocation?.coords) {
        resolvedWithRecentLocation = true;
        setUserLocation({
          latitude: recentLocation.coords.latitude,
          longitude: recentLocation.coords.longitude,
        });
        setLocationStatus('ready');
      }

      const currentLocation = await withTimeout(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        CITY_LOCATION_TIMEOUT_MS
      );

      if (currentLocation?.coords) {
        setUserLocation({
          latitude: currentLocation.coords.latitude,
          longitude: currentLocation.coords.longitude,
        });
        setLocationStatus('ready');
      }
    } catch (err) {
      if (!resolvedWithRecentLocation) setLocationStatus('unavailable');
    }
  }, []);

  const loadCities = useCallback(async ({ initial = false } = {}) => {
    if (useProvidedMotels) {
      setCityDistanceMotels(motels);
      if (initial) setLoading(false);
      return;
    }
    try {
      if (initial) setLoading(true);
      setError(null);
      const [loadedCities, loadedMotels] = await Promise.all([
        fetchCities(),
        searchAndFilterMotels('', null),
      ]);
      setCities(loadedCities);
      setCityDistanceMotels(loadedMotels?.length ? loadedMotels : motels);
    } catch (err) {
      setError(err?.message || 'Error al cargar ciudades');
      setCityDistanceMotels(motels);
    } finally {
      if (initial) setLoading(false);
    }
  }, [motels, useProvidedMotels]);

  useEffect(() => {
    loadCities({ initial: true });
  }, [loadCities]);

  useEffect(() => {
    loadUserLocation();
  }, [loadUserLocation]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadCities();
    } finally {
      setRefreshing(false);
    }
  }, [loadCities]);

  // Agrupar moteles por ciudad
  const citiesData = useMemo(() => {
    const motelsByNormalizedCity = new Map();

    cityDistanceMotels.forEach((motel) => {
      const cityName = motel.ciudad || motel.city || 'Sin ciudad';
      const cityKey = normalizeCityName(cityName);
      if (!cityKey) return;
      const current = motelsByNormalizedCity.get(cityKey) || [];
      current.push(motel);
      motelsByNormalizedCity.set(cityKey, current);
    });

    const enrichCityWithDistance = (city) => {
      if (!userLocation) return city;

      const cityMotels = city.motels?.length
        ? city.motels
        : motelsByNormalizedCity.get(normalizeCityName(city.name)) || [];

      const nearestDistance = cityMotels.reduce((nearest, motel) => {
        const coordinates = getMotelCoordinates(motel);
        if (!coordinates) return nearest;

        const distance = calculateDistance(
          userLocation.latitude,
          userLocation.longitude,
          coordinates.latitude,
          coordinates.longitude
        );

        return Number.isFinite(distance) ? Math.min(nearest, distance) : nearest;
      }, Number.POSITIVE_INFINITY);

      if (!Number.isFinite(nearestDistance)) return city;
      return {
        ...city,
        distance: nearestDistance,
      };
    };

    const sortCities = (items) => {
      return [...items].sort((a, b) => {
        const distanceA = Number.isFinite(a.distance) ? a.distance : Number.POSITIVE_INFINITY;
        const distanceB = Number.isFinite(b.distance) ? b.distance : Number.POSITIVE_INFINITY;

        if (distanceA !== distanceB) return distanceA - distanceB;
        return a.name.localeCompare(b.name);
      });
    };

    if (cities.length > 0) {
      return sortCities(cities
        .map((city) => ({
          name: city.name,
          count: city.count || 0,
          motels: [],
        }))
        .map(enrichCityWithDistance));
    }

    if (cityDistanceMotels.length === 0) return [];

    const citiesMap = {};

    cityDistanceMotels.forEach((motel) => {
      const city = motel.ciudad || motel.city || 'Sin ciudad';
      if (!citiesMap[city]) {
        citiesMap[city] = [];
      }
      citiesMap[city].push(motel);
    });

    return sortCities(Object.keys(citiesMap)
      .map((cityName) => ({
        name: cityName,
        count: citiesMap[cityName].length,
        motels: citiesMap[cityName],
      }))
      .map(enrichCityWithDistance));
  }, [cities, cityDistanceMotels, userLocation]);

  const mixedItems = useMemo(() => {
    if (loading || adsLoading) {
      return citiesData.map((city) => ({ type: 'motel', data: city }));
    }
    return mixAdvertisements(citiesData, listAds);
  }, [citiesData, listAds, loading, adsLoading]);

  const handleCityPress = async (city) => {
    if (mode === 'promos' && useProvidedMotels) {
      const cityKey = normalizeCityName(city.name);
      const filteredMotels = motels.filter((motel) => (
        normalizeCityName(motel.ciudad || motel.city) === cityKey
      ));

      navigation.navigate('MotelList', {
        title: `Promos en ${city.name}`,
        motels: filteredMotels,
        listType: 'promos',
      });
      return;
    }

    if (expandedCity === city.name) {
      setExpandedCity(null);
      return;
    }

    setExpandedCity(city.name);
    if (motelsByCity[city.name]) return;

    setLoadingCity(city.name);
    try {
      const cityMotels = city.motels?.length ? city.motels : await fetchMotels({ city: city.name });
      setMotelsByCity((current) => ({ ...current, [city.name]: cityMotels || [] }));
    } catch (err) {
      setError(err?.message || 'Error al cargar moteles');
    } finally {
      setLoadingCity(null);
    }
  };

  const handleAdClick = (ad) => {
    if (!ad) return;
    trackAdEvent(ad.id, 'CLICK');
    setSelectedAd(ad);
    setShowAdDetailModal(true);
  };

  const handleAdView = (ad) => {
    if (!ad) return;
    trackAdEvent(ad.id, 'VIEW');
  };

  const headerPaddingTop = insets.top + 12;
  const headerTitle = mode === 'promos' ? 'Promos por ciudad' : 'Moteles por ciudad';

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>
      {/* Header personalizado con animación */}
      <Animated.View
        entering={SlideInLeft.duration(400).springify()}
        style={[styles.header, { paddingTop: headerPaddingTop }]}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{headerTitle}</Text>
        <View style={styles.placeholder} />
      </Animated.View>

      {/* Contenido */}
      <View style={styles.content}>
        <Animated.View entering={FadeIn.delay(200).duration(500)}>
          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color={COLORS.primary} />
              <Text style={styles.subtitle}>Cargando ciudades...</Text>
            </View>
          ) : (
            <View>
              <Text style={styles.subtitle}>
                {citiesData.length} {citiesData.length === 1 ? 'ciudad disponible' : 'ciudades disponibles'}
              </Text>
              {locationStatus === 'loading' && (
                <Text style={styles.locationHint}>Ordenando por tu ubicación...</Text>
              )}
              {(locationStatus === 'denied' || locationStatus === 'unavailable') && (
                <Text style={styles.locationHint}>Activá la ubicación para ordenar por cercanía.</Text>
              )}
            </View>
          )}
          {error && !loading && (
            <Text style={styles.errorText}>{error}</Text>
          )}
        </Animated.View>

        {loading ? (
          <View style={styles.listContent}>
            {Array.from({ length: 6 }).map((_, index) => (
              <CityCardSkeleton key={`city-skeleton-${index}`} index={index} />
            ))}
          </View>
        ) : (
          <FlatList
            data={mixedItems}
            keyExtractor={(item, index) => `${item.type}-${item.data?.name || item.data?.id || index}`}
            renderItem={({ item, index }) => {
              if (item.type === 'ad') {
                return (
                  <AnimatedCityAdCard
                    item={item.data}
                    index={index}
                    onPress={handleAdClick}
                  />
                );
              }

              const city = item.data;
              const isExpanded = expandedCity === city.name;
              const cityMotels = motelsByCity[city.name] || [];
              return (
                <View>
                  <AnimatedCityCard item={city} index={index} onPress={handleCityPress} />
                  {isExpanded && <View style={styles.expandedCityContent}>
                    {loadingCity === city.name ? <View style={styles.loadingRow}><ActivityIndicator size="small" color={COLORS.primary} /><Text style={styles.subtitle}>Cargando moteles...</Text></View> : cityMotels.length === 0 ? <Text style={styles.emptyCityText}>No hay moteles publicados en esta ciudad.</Text> : cityMotels.map((motel) => <MotelCard key={motel.id} motel={motel} showFavoriteAction={false} onPress={() => navigation.navigate('MotelDetail', { motelId: motel.id })} />)}
                  </View>}
                </View>
              );
            }}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[COLORS.primary]} />}
            maxToRenderPerBatch={10}
            initialNumToRender={10}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={<AnimatedEmptyState />}
          />
        )}
      </View>

      <AdDetailModal
        visible={showAdDetailModal}
        ad={selectedAd}
        onClose={() => {
          setShowAdDetailModal(false);
          setSelectedAd(null);
        }}
        onTrackClick={(adId) => trackAdEvent(adId, 'CLICK')}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
    backgroundColor: COLORS.white,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.card,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textLight,
    marginTop: 12,
    marginBottom: 12,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorText: {
    marginTop: 6,
    color: COLORS.error,
    fontSize: 12,
  },
  locationHint: {
    color: COLORS.textLight,
    fontSize: 12,
    marginTop: -8,
    marginBottom: 12,
  },
  listContent: {
    paddingBottom: 24,
  },
  expandedCityContent: {
    paddingTop: 4,
    paddingBottom: 8,
  },
  emptyCityText: {
    color: COLORS.textLight,
    fontSize: 14,
    paddingVertical: 16,
    textAlign: 'center',
  },
  cityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.backgroundDark,
    borderRadius: 16,
    padding: 12,
    marginVertical: 4,
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  adCityCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: '#FFE5B4',
  },
  cityCardSkeleton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.backgroundDark,
    borderRadius: 16,
    padding: 12,
    marginVertical: 4,
  },
  iconSkeleton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.card,
    marginRight: 12,
  },
  textSkeleton: {
    flex: 1,
    gap: 8,
  },
  lineSkeleton: {
    height: 12,
    width: '60%',
    borderRadius: 6,
    backgroundColor: COLORS.card,
  },
  lineSkeletonShort: {
    height: 10,
    width: '40%',
    borderRadius: 6,
    backgroundColor: COLORS.card,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.accentLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  adIconContainer: {
    backgroundColor: '#FFF3DB',
  },
  cityInfo: {
    flex: 1,
  },
  adBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFE5B4',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    marginBottom: 4,
  },
  adBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#D97706',
    letterSpacing: 0.3,
  },
  cityName: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 2,
  },
  adTitle: {
    color: '#2A0038',
    fontWeight: '700',
  },
  cityCount: {
    fontSize: 12,
    color: COLORS.textLight,
  },
  adSubtitle: {
    color: '#888',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 80,
  },
  emptyText: {
    fontSize: 16,
    color: COLORS.textLight,
    marginTop: 16,
    textAlign: 'center',
  },
});
