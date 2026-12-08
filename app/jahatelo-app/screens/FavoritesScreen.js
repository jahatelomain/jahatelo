import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, RefreshControl, AccessibilityInfo } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  cancelAnimation,
} from '../utils/reanimatedCompat';
import { useFavorites } from '../hooks/useFavorites';
import { useOnlineRetry } from '../hooks/useOnlineRetry';
import { fetchMotelBySlug } from '../services/motelsApi';
import MotelCard from '../components/MotelCard';
import { COLORS } from '../constants/theme';
import LoadingScreen from '../components/LoadingScreen';

export default function FavoritesScreen() {
  const navigation = useNavigation();
  const { favorites, toggleFavorite, loadFavorites } = useFavorites();
  const [favoriteMotels, setFavoriteMotels] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  // Resiliencia offline: reintentar carga al volver a tener conexión
  useOnlineRetry(() => {
    loadFavorites();
  });

  // Detectar preferencia de reducción de movimiento
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      setReduceMotion(enabled);
    });
  }, []);

  // Recargar favoritos frescos del servidor cada vez que la pantalla se enfoca
  useFocusEffect(
    useCallback(() => {
      loadFavorites();
    }, [])
  );

  // Animación del corazón en empty state
  const heartScale = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      heartScale.value = 1;
      return;
    }
    // Beating heart animation
    heartScale.value = withRepeat(
      withSequence(
        withTiming(1.15, { duration: 750 }),
        withTiming(1, { duration: 750 })
      ),
      -1, // Infinite
      false
    );
    return () => cancelAnimation(heartScale);
  }, [heartScale, reduceMotion]);

  // Cargar datos completos de favoritos si faltan campos
  useEffect(() => {
    const loadFavoritesData = async () => {
      // Verificar si hay favoritos que necesitan completarse (migrados del formato viejo)
      const needsCompletion = favorites.some(fav => !fav.nombre || !fav.slug);

      if (needsCompletion) {
        setLoading(true);
        try {
          // Cargar datos completos para favoritos que solo tienen ID
          const promises = favorites.map(async (fav) => {
            if (!fav.nombre || !fav.slug) {
              // Este favorito viene del formato viejo, completar datos
              try {
                const fullData = await fetchMotelBySlug(fav.id);
                // Actualizar el contexto con datos completos
                toggleFavorite(fullData); // Esto reemplazará el objeto incompleto
                return fullData;
              } catch (err) {
                console.error(`Error al completar favorito ${fav.id}:`, err);
                return fav; // Mantener el favorito incompleto si falla
              }
            }
            return fav;
          });

          const completedFavorites = await Promise.all(promises);
          setFavoriteMotels(completedFavorites.filter(m => m !== null));
        } catch (err) {
          console.error('Error al completar favoritos:', err);
          setFavoriteMotels(favorites);
        } finally {
          setLoading(false);
        }
      } else {
        // Favoritos ya tienen datos completos
        setFavoriteMotels(favorites);
      }
    };

    loadFavoritesData();
  }, [favorites]);

  const handleMotelPress = (motel) => {
    navigation.navigate('MotelDetail', {
      motelSlug: motel.slug || motel.id,
      motelId: motel.id, // Mantener compatibilidad
    });
  };

  const renderMotelCard = ({ item }) => (
    <MotelCard
      motel={item}
      onPress={() => handleMotelPress(item)}
    />
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadFavorites();
    } finally {
      setRefreshing(false);
    }
  }, [loadFavorites]);

  const animatedHeartStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: heartScale.value }],
    };
  });

  // Mostrar loading mientras completa favoritos
  if (loading) {
    return <LoadingScreen message="Cargando favoritos" />;
  }

  // Mostrar mensaje cuando no hay favoritos
  if (favorites.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.emptyContainer}>
          <Animated.View style={animatedHeartStyle}>
            <Ionicons name="heart-outline" size={80} color={COLORS.gray} />
          </Animated.View>
          <Text style={styles.emptyTitle}>Sin favoritos aún</Text>
          <Text style={styles.emptyText}>
            Todavía no agregaste moteles a favoritos.{'\n'}
            Tocá el corazón en cualquier motel para guardarlo aquí.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Mis Favoritos</Text>
        <Text style={styles.headerSubtitle}>
          {favorites.length} {favorites.length === 1 ? 'motel' : 'moteles'}
        </Text>
      </View>

      <FlatList
        data={favoriteMotels}
        renderItem={renderMotelCard}
        keyExtractor={item => item.slug || item.id}
        maxToRenderPerBatch={10}
        initialNumToRender={10}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[COLORS.primary]} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.backgroundDark,
  },
  header: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: COLORS.textLight,
  },
  listContent: {
    padding: 16,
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
    color: COLORS.textLight,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.textLight,
    marginTop: 24,
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 16,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 24,
  },
});
