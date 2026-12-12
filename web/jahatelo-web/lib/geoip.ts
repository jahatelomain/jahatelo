/**
 * GeoIP local con MaxMind GeoLite2
 *
 * Requiere: npm install maxmind
 * Base de datos: ./data/GeoLite2-City.mmdb (descargada vía geoipupdate o cron)
 *
 * Si la base no existe aún, devuelve null sin error para que el sistema
 * funcione normalmente hasta que se configure MaxMind.
 */

import type { Reader, CityResponse } from 'maxmind';

let reader: Reader<CityResponse> | null = null;
let loadAttempted = false;

export interface GeoResult {
  countryCode: string;
  countryName: string;
  region: string | null;
  city: string | null;
  isp: string | null;
  latitude: number | null;
  longitude: number | null;
}

/**
 * Inicializa el lector de GeoLite2.
 * Se llama automáticamente en la primera consulta.
 * Si la base no existe, marca como cargado y devuelve null en lookup().
 */
async function ensureLoaded(): Promise<void> {
  if (loadAttempted) return;
  loadAttempted = true;

  try {
    const maxmind = await import('maxmind');
    const path = await import('path');
    const fs = await import('fs');

    const dbPath = path.join(process.cwd(), 'data', 'GeoLite2-City.mmdb');

    if (!fs.existsSync(dbPath)) {
      console.warn('[geoip] Base GeoLite2-City.mmdb no encontrada en ./data/. Geolocalización desactivada hasta que se descargue.');
      return;
    }

    reader = await maxmind.open<CityResponse>(dbPath);
    console.log('[geoip] Base GeoLite2 cargada correctamente');
  } catch (error) {
    console.error('[geoip] Error cargando base GeoLite2:', error instanceof Error ? error.message : error);
    reader = null;
  }
}

/**
 * Resuelve ubicación aproximada desde una IP pública.
 * Devuelve null si la base no está cargada o la IP no es resoluble.
 */
export async function lookupIp(ip: string): Promise<GeoResult | null> {
  await ensureLoaded();

  if (!reader) return null;

  // Ignorar IPs privadas, localhost y direcciones no válidas
  if (!ip || ip === 'unknown' || ip.startsWith('127.') || ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('::1')) {
    return null;
  }

  try {
    const result = reader.get(ip);
    if (!result) return null;

    const countryCode = result.country?.iso_code;
     const countryName = result.country?.names?.es ?? result.country?.names?.en;

     // Si no hay país resuelto, no es un resultado útil
     if (!countryCode || !countryName) return null;

     return {
     countryCode,
     countryName,
     region: result.subdivisions?.[0]?.names?.es ?? result.subdivisions?.[0]?.names?.en ?? null,
     city: result.city?.names?.es ?? result.city?.names?.en ?? null,
     isp: result.traits?.isp ?? result.traits?.organization ?? null,
     latitude: result.location?.latitude ?? null,
     longitude: result.location?.longitude ?? null,
     };
  } catch {
    return null;
  }
}

/**
 * Extrae la IP real del cliente desde headers de proxy.
 * Usa x-forwarded-for (primer valor) o x-real-ip como fallback.
 */
export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (forwarded && forwarded !== 'unknown') return forwarded;

  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp && realIp !== 'unknown') return realIp;

  return 'unknown';
}