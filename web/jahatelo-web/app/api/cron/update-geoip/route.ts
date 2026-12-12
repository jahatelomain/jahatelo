import { NextRequest, NextResponse } from 'next/server';
import { authorizeCron } from '@/lib/cronAuth';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

/**
 * GET /api/cron/update-geoip
 *
 * Descarga y actualiza la base MaxMind GeoLite2-City usando geoipupdate.
 * Requiere:
 *   - geoipupdate instalado en el sistema (brew install geoipupdate en macOS)
 *   - Archivo /etc/GeoIP.conf o ./GeoIP.conf con AccountID y LicenseKey
 *   - Variable MAXMIND_LICENSE_KEY en .env como alternativa
 *
 * Protegido por CRON_SECRET. Ejecutar 1x/semana via Vercel Cron o crontab.
 *
 * Alternativa sin geoipupdate: descargar manualmente desde
 * https://www.maxmind.com/en/geolite2/signup y subir GeoLite2-City.mmdb a ./data/
 */
export async function GET(request: NextRequest) {
  const authError = authorizeCron(request);
  if (authError) return authError;

  const dataDir = path.join(process.cwd(), 'data');
  const dbPath = path.join(dataDir, 'GeoLite2-City.mmdb');

  // Asegurar que el directorio data existe
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  try {
    // Intentar geoipupdate primero
    const confPath = path.join(process.cwd(), 'GeoIP.conf');
    const hasConf = fs.existsSync(confPath) || fs.existsSync('/etc/GeoIP.conf');
    const licenseKey = process.env.MAXMIND_LICENSE_KEY;

    if (hasConf || licenseKey) {
      // Crear conf temporal si solo tenemos la license key
      let confArg = '';
      if (!hasConf && licenseKey) {
        const accountId = process.env.MAXMIND_ACCOUNT_ID || '0';
        const tempConf = path.join(dataDir, 'GeoIP.conf.tmp');
        fs.writeFileSync(tempConf, `AccountID ${accountId}\nLicenseKey ${licenseKey}\nEditionIDs GeoLite2-City\nDatabaseDirectory ${dataDir}\n`);
        confArg = `-f ${tempConf}`;
      } else {
        confArg = confPath ? `-f ${confPath}` : '';
      }

      execSync(`geoipupdate ${confArg}`, { timeout: 120000, stdio: 'pipe' });

      // Limpiar conf temporal
      const tempConf = path.join(dataDir, 'GeoIP.conf.tmp');
      if (fs.existsSync(tempConf)) fs.unlinkSync(tempConf);
    } else {
      return NextResponse.json({
        success: false,
        error: 'No se encontró GeoIP.conf ni MAXMIND_LICENSE_KEY. Configurá uno de los dos.',
      }, { status: 400 });
    }

    const stats = fs.existsSync(dbPath) ? fs.statSync(dbPath) : null;

    return NextResponse.json({
      success: true,
      dbPath,
      sizeMB: stats ? Math.round(stats.size / 1024 / 1024 * 10) / 10 : null,
      updatedAt: stats?.mtime?.toISOString() ?? null,
      ranAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[cron/update-geoip] Error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown',
    }, { status: 500 });
  }
}