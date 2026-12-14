const MAXMIND_LICENSE_KEY = process.env.MAXMIND_LICENSE_KEY;
const MAXMIND_URL = 'https://geolite.maxmind.com/geoip/v2.1/city/me';

export async function getGeoFromIP() {
  if (!MAXMIND_LICENSE_KEY) {
    console.warn('MaxMind license key not configured');
    return null;
  }

  try {
    // MaxMind GeoLite2 usa Basic Auth donde el username es la License Key y el password está vacío
    const authHeader = 'Basic ' + Buffer.from(`${MAXMIND_LICENSE_KEY}:`).toString('base64');

    const response = await fetch(MAXMIND_URL, {
      headers: {
        'Accept': 'application/json',
        'Authorization': authHeader,
      },
      next: { revalidate: 3600 },
    });

    if (!response.ok) {
      throw new Error(`MaxMind API error: ${response.status}`);
    }

    const data = await response.json();
    
    return {
      country: data.country?.names?.es || data.country?.names?.en || 'Desconocido',
      city: data.city?.names?.es || data.city?.names?.en || 'Desconocida',
      latitude: data.location?.latitude,
      longitude: data.location?.longitude,
    };
  } catch (error) {
    console.error('Error fetching geo data from MaxMind:', error);
    return null;
  }
}