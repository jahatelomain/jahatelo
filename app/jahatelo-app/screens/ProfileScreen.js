import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity,  ActivityIndicator, Image, Linking, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import useTheme from '../hooks/useTheme';
import { COLORS, STATUS_COLORS } from '../constants/theme';
import { APP_BUILD_LABEL } from '../constants/appBuild';
import { showMessage } from '../utils/appFeedback';
import { useAuth } from '../contexts/AuthContext';
import {
  clearCache,
  clearSearchHistory,
  getCacheSize,
  formatCacheSize,
  getLastSync,
  getRecentViews,
} from '../services/cacheService';
import LoadingScreen from '../components/LoadingScreen';
import { useOnlineRetry } from '../hooks/useOnlineRetry';

export default function ProfileScreen() {
  const navigation = useNavigation();
  const { colors } = useTheme();
  const { user, isAuthenticated, logout, isLoading: authLoading } = useAuth();
  const [cacheSize, setCacheSize] = useState('0 Bytes');
  const [recentViewsCount, setRecentViewsCount] = useState(0);
  const [lastSyncDate, setLastSyncDate] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showDataTools, setShowDataTools] = useState(false);

  // Cargar información del caché al montar
  useEffect(() => {
    loadCacheInfo();
  }, []);

  const loadCacheInfo = async () => {
    try {
      const [size, recentViews, lastSync] = await Promise.all([
        getCacheSize(),
        getRecentViews(),
        getLastSync(),
      ]);

      setCacheSize(formatCacheSize(size));
      setRecentViewsCount(recentViews.length);
      if (lastSync) {
        setLastSyncDate(new Date(lastSync));
      }
    } catch (error) {
      console.error('Error loading cache info:', error);
    }
  };

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadCacheInfo();
    } finally {
      setRefreshing(false);
    }
  }, []);

  // Retry automático al reconectar a internet (patrón HomeScreen)
  // ProfileScreen no tiene estado de error de red propio, pero el hook
  // garantiza que si el usuario vuelve online tras un fallo silencioso de
  // cacheService, la info se refresca automáticamente.
  useOnlineRetry(useCallback(() => {
    loadCacheInfo();
  }, []));

  const handleRegisterMotel = () => {
    navigation.navigate('RegisterMotel');
  };

  const handleLegalPress = (title, content) => {
    navigation.navigate('Legal', { title, content });
  };

  const handleOpenExternalLink = async (url) => {
    try {
      await Linking.openURL(url);
    } catch (error) {
      console.error('Error opening external URL:', error);
      showMessage('Error', 'No se pudo abrir el enlace');
    }
  };

  const handleClearCache = () => {
    showMessage(
      'Limpiar caché',
      '¿Estás seguro de que quieres eliminar todos los datos guardados? Esto incluye moteles guardados, historial de búsquedas y vistos recientemente.\n\nTus favoritos NO serán eliminados.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Limpiar',
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            const success = await clearCache();
            if (success) {
              showMessage('Éxito', 'Caché limpiado correctamente');
              await loadCacheInfo();
            } else {
              showMessage('Error', 'No se pudo limpiar el caché');
            }
            setLoading(false);
          },
        },
      ]
    );
  };

  const handleClearSearchHistory = () => {
    showMessage(
      'Limpiar historial',
      '¿Deseas eliminar tu historial de búsquedas?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Limpiar',
          style: 'destructive',
          onPress: async () => {
            const success = await clearSearchHistory();
            if (success) {
              showMessage('Éxito', 'Historial de búsquedas limpiado');
            }
          },
        },
      ]
    );
  };

  const handleLogout = () => {
    showMessage(
      'Cerrar Sesión',
      '¿Estás seguro que deseas cerrar sesión?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Cerrar Sesión',
          style: 'destructive',
          onPress: async () => {
            await logout();
            showMessage('Sesión cerrada', 'Has cerrado sesión exitosamente');
          },
        },
      ]
    );
  };

  // Loading state
  if (authLoading) {
    return <LoadingScreen message="Cargando perfil" />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[colors.primary]} />}
      >
        {/* Header Section */}
        <View style={styles.header}>
          <View style={styles.avatarContainer}>
            {isAuthenticated && user?.profilePhoto ? (
              <Image source={{ uri: user.profilePhoto }} style={styles.avatar} cachePolicy="memory-disk" />
            ) : (
              <Ionicons name="person" size={40} color={colors.white} />
            )}
          </View>

          {isAuthenticated ? (
            <>
              <Text style={styles.headerTitle}>{user?.name || 'Usuario'}</Text>
              <Text style={styles.headerSubtitle}>{user?.email}</Text>

              {/* Stats for authenticated users */}
              {user?.stats && (
                <View style={styles.statsContainer}>
                  <View style={styles.statItem}>
                    <Ionicons name="heart" size={24} color={colors.primary} />
                    <Text style={styles.statValue}>{user.stats.favoritesCount || 0}</Text>
                    <Text style={styles.statLabel}>Favoritos</Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.statItem}>
                    <Ionicons name="star" size={24} color={colors.primary} />
                    <Text style={styles.statValue}>{user.stats.reviewsCount || 0}</Text>
                    <Text style={styles.statLabel}>Reseñas</Text>
                  </View>
                </View>
              )}
            </>
          ) : (
            <>
              <Text style={styles.headerTitle}>Modo invitado</Text>
              <Text style={styles.headerSubtitle}>
                Iniciá sesión para sincronizar tus favoritos
              </Text>

              {/* Login/Register buttons for guest */}
              <View style={styles.authButtonsContainer}>
                <TouchableOpacity
                 style={styles.loginButton}
                 onPress={() => navigation.navigate('Login')}
                 accessibilityRole="button"
                 accessibilityLabel="Iniciar sesión"
                 >
                  <Text style={styles.loginButtonText}>Iniciar sesión</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.registerButton}
                  onPress={() => navigation.navigate('Register')}
                  accessibilityRole="button"
                  accessibilityLabel="Crear cuenta"
                >
                  <Text style={styles.registerButtonText}>Crear cuenta</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>

        {/* Registrar tu motel */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Para moteles</Text>
          <View style={styles.optionsContainer}>
            <OptionRow
              icon="business"
              title="Registrar tu motel"
              onPress={handleRegisterMotel}
            />
          </View>
        </View>

        {/* Preferencias */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Preferencias y actividad</Text>
          <View style={styles.optionsContainer}>
            <OptionRow
              icon="settings-outline"
              title="Notificaciones y sonido"
              onPress={() => navigation.navigate('NotificationPreferences')}
            />
            <OptionRow
              icon="ticket-outline"
              title="Mis códigos de promo"
              onPress={() => navigation.navigate('PromoHistory')}
            />
          </View>
        </View>

        {/* Herramientas secundarias: ocultas hasta que el usuario las necesite. */}
        <View style={styles.section}>
          <View style={styles.optionsContainer}>
            <TouchableOpacity
              style={styles.optionRow}
              onPress={() => setShowDataTools((current) => !current)}
              accessibilityRole="button"
              accessibilityState={{ expanded: showDataTools }}
              accessibilityLabel="Datos y almacenamiento"
            >
              <View style={styles.optionLeft}>
                <Ionicons name="archive-outline" size={24} color={colors.primary} />
                <Text style={styles.optionTitle}>Datos y almacenamiento</Text>
              </View>
              <Ionicons name={showDataTools ? 'chevron-up' : 'chevron-down'} size={20} color={colors.gray} />
            </TouchableOpacity>

            {showDataTools && (
              <>
            {/* Info Row - Cache Size */}
            <View style={styles.infoRow}>
              <View style={styles.optionLeft}>
                <Ionicons name="archive-outline" size={24} color={colors.primary} />
                <View style={styles.infoContent}>
                  <Text style={styles.optionTitle}>Datos guardados</Text>
                  <Text style={styles.infoSubtitle}>{cacheSize}</Text>
                </View>
              </View>
            </View>

            {/* Info Row - Recent Views */}
            <View style={styles.infoRow}>
              <View style={styles.optionLeft}>
                <Ionicons name="time-outline" size={24} color={colors.primary} />
                <View style={styles.infoContent}>
                  <Text style={styles.optionTitle}>Vistos recientemente</Text>
                  <Text style={styles.infoSubtitle}>
                    {recentViewsCount} {recentViewsCount === 1 ? 'motel' : 'moteles'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Info Row - Last Sync */}
            {lastSyncDate && (
              <View style={styles.infoRow}>
                <View style={styles.optionLeft}>
                  <Ionicons name="sync-outline" size={24} color={colors.primary} />
                  <View style={styles.infoContent}>
                    <Text style={styles.optionTitle}>Última sincronización</Text>
                    <Text style={styles.infoSubtitle}>
                      {lastSyncDate.toLocaleString('es-PY', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {/* Action Row - Clear Search History */}
            <OptionRow
              icon="search-outline"
              title="Limpiar historial de búsquedas"
              onPress={handleClearSearchHistory}
            />

            {/* Action Row - Clear Cache */}
            <TouchableOpacity
              style={styles.optionRow}
              onPress={handleClearCache}
              disabled={loading}
              activeOpacity={0.7}
            >
              <View style={styles.optionLeft}>
                <Ionicons name="trash-outline" size={24} color={STATUS_COLORS.dangerSoft} />
                <Text style={[styles.optionTitle, { color: STATUS_COLORS.dangerSoft }]}>
                  Limpiar todos los datos guardados
                </Text>
              </View>
              {loading ? (
                <ActivityIndicator size="small" color={STATUS_COLORS.dangerSoft} />
              ) : (
                <Ionicons name="chevron-forward" size={20} color={colors.gray} />
              )}
            </TouchableOpacity>
              </>
            )}
          </View>
        </View>

        {/* Ayuda y privacidad */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Ayuda y privacidad</Text>
          <View style={styles.optionsContainer}>
            <OptionRow
              icon="mail-outline"
              title="Contáctanos"
              onPress={() => navigation.navigate('Contact')}
            />
          </View>
        </View>

        {/* Información legal y control de datos */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Legal y datos</Text>
          <View style={styles.optionsContainer}>
            <OptionRow
              icon="document-text-outline"
              title="Términos y condiciones"
              onPress={() => handleOpenExternalLink('https://www.jahatelo.com/terminos')}
            />
            <OptionRow
              icon="shield-checkmark-outline"
              title="Política de privacidad"
              onPress={() => handleOpenExternalLink('https://www.jahatelo.com/privacidad')}
            />
            {isAuthenticated && (
              <>
                <OptionRow
                  icon="document-outline"
                  title="Solicitar eliminación de datos"
                  onPress={() => handleOpenExternalLink('https://www.jahatelo.com/eliminar-cuenta#eliminar-datos')}
                />
                <OptionRow
                  icon="person-remove-outline"
                  title="Solicitar eliminación de cuenta"
                  onPress={() => handleOpenExternalLink('https://www.jahatelo.com/eliminar-cuenta')}
                />
              </>
            )}
          </View>
        </View>

        {/* Sobre Jahatelo */}
        <View style={styles.section}>
          <View style={styles.optionsContainer}>
            <OptionRow
              icon="information-circle-outline"
              title="Sobre Jahatelo"
              onPress={() => handleLegalPress(
                'Sobre Jahatelo',
                `Jahatelo te ayuda a descubrir y comparar moteles en Paraguay.\n\nReunimos información útil para que encuentres una opción adecuada de forma rápida y discreta.\n\nVersión instalada: ${APP_BUILD_LABEL}`
              )}
            />
          </View>
          <View style={styles.buildInfo}>
            <Ionicons name="code-slash-outline" size={15} color={colors.gray} />
            <Text style={styles.buildInfoText}>Versión instalada: {APP_BUILD_LABEL}</Text>
          </View>
        </View>

        {/* Logout Button (only for authenticated users) */}
        {isAuthenticated && (
          <View style={styles.section}>
            <View style={styles.optionsContainer}>
              <TouchableOpacity
               style={styles.logoutButton}
               onPress={handleLogout}
               accessibilityRole="button"
               accessibilityLabel="Cerrar sesión"
               >
               <Ionicons name="log-out-outline" size={24} color={STATUS_COLORS.dangerSoft} />
               <Text style={styles.logoutText}>Cerrar sesión</Text>
               </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Footer spacing */}
        <View style={styles.footer} />
      </ScrollView>
    </SafeAreaView>
  );
}

// Reusable OptionRow Component
function OptionRow({ icon, title, onPress }) {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      style={styles.optionRow}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.optionLeft}>
        <Ionicons name={icon} size={24} color={colors.primary} />
        <Text style={styles.optionTitle}>{title}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.gray} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.backgroundDark,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  header: {
    backgroundColor: COLORS.white,
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  avatarContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    overflow: 'hidden',
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 14,
    color: COLORS.textLight,
    textAlign: 'center',
    lineHeight: 20,
  },
  authButtonsContainer: {
    width: '100%',
    marginTop: 20,
    gap: 12,
  },
  loginButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  loginButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
  },
  registerButton: {
    backgroundColor: COLORS.white,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  registerButtonText: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: '600',
  },
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    paddingHorizontal: 32,
  },
  statItem: {
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: COLORS.border,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.textLight,
    marginTop: 4,
  },
  section: {
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 12,
    paddingHorizontal: 16,
  },
  optionsContainer: {
    backgroundColor: COLORS.white,
    marginHorizontal: 16,
    borderRadius: 8,
    overflow: 'hidden',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  buildInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingTop: 12,
  },
  buildInfoText: {
    color: COLORS.gray,
    fontSize: 12,
    fontWeight: '500',
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    color: COLORS.text,
    marginLeft: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  infoContent: {
    marginLeft: 12,
    flex: 1,
  },
  infoSubtitle: {
    fontSize: 14,
    color: COLORS.textLight,
    marginTop: 2,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    gap: 12,
  },
  logoutText: {
    fontSize: 16,
    color: STATUS_COLORS.dangerSoft,
    fontWeight: '600',
  },
  footer: {
    height: 32,
  },
});
