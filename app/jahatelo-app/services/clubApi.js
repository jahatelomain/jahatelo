import { getApiRoot } from './apiBaseUrl';
import { getStoredToken } from './authApi';
import { fetchWithTimeout } from '../utils/fetchWithTimeout';

const API_URL = getApiRoot();

/**
 * Verifica si el usuario autenticado es suscriptor activo de Jahatelo Club.
 * Retorna { isMember: boolean } o null si no hay sesión / error de red.
 */
export async function fetchUserClubStatus() {
  try {
    const token = await getStoredToken();
    if (!token) return { isMember: false };

    const response = await fetchWithTimeout(`${API_URL}/api/user/club`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      // 401/403 → no autenticado o sin acceso; tratar como no miembro
      if (response.status === 401 || response.status === 403) {
        return { isMember: false };
      }
      throw new Error(`Club status ${response.status}`);
    }

    const data = await response.json();
    return { isMember: Boolean(data?.isMember ?? data?.active ?? data?.subscribed) };
  } catch (error) {
    if (__DEV__) console.warn('[clubApi] fetchUserClubStatus failed:', error);
    return { isMember: false };
  }
}