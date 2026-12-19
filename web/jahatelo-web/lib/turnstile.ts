/**
 * Verificación server-side de tokens de Cloudflare Turnstile.
 *
 * Endpoint oficial: https://siteverify.cloudflare.com/siteverify
 * Resultados:
 * - 'ok'            → token válido (permitir)
 * - 'invalid'       → token ausente/inválido/replay (rechazar)
 * - 'misconfigured' → secret mal configurada o error de red (fail-open + log)
 *
 * El fail-open solo aplica a `misconfigured`: si la secret está mal cargada o
 * Cloudflare es inalcanzable, no bloqueamos registros reales. Un token
 * ausente o inválido con la secret bien configurada siempre se rechaza.
 */

const SITEVERIFY_URL = 'https://siteverify.cloudflare.com/siteverify';

export type TurnstileResult = 'ok' | 'invalid' | 'misconfigured';

export async function verifyTurnstileToken(
  token: string,
  remoteip: string | null,
  secret: string
): Promise<TurnstileResult> {
  if (!token) return 'invalid';

  try {
    const res = await fetch(SITEVERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret,
        response: token,
        ...(remoteip ? { remoteip } : {}),
      }),
      signal: AbortSignal.timeout(8000),
    });

    let data: { success?: boolean; 'error-codes'?: string[] };
    try {
      data = await res.json();
    } catch {
      // Respuesta no-JSON (proxy intermedio, outage): no bloquear registros.
      return 'misconfigured';
    }

    if (data?.success === true) return 'ok';

    const codes = Array.isArray(data?.['error-codes']) ? data['error-codes'] : [];
    if (
      codes.includes('missing-input-secret') ||
      codes.includes('invalid-input-secret')
    ) {
      return 'misconfigured';
    }
    return 'invalid';
  } catch {
    // Error de red / timeout hacia Cloudflare: fail-open para no trabar
    // registros reales. Se loguea desde el caller.
    return 'misconfigured';
  }
}
