'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { useAuth } from '@/contexts/AuthContext';
import GoogleLoginButton from '@/components/GoogleLoginButton';
import { trackVisitor } from '@/lib/analytics';

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: Record<string, unknown>) => string | number;
      remove: (widgetId: string | number) => void;
      reset: (widgetId?: string | number) => void;
    };
  }
}

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect') || '/';
  const { register, refreshUser } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // --- Cloudflare Turnstile (anti-bot) ---
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const widgetContainerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | number | null>(null);
  const renderWidgetRef = useRef<(() => void) | null>(null);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileError, setTurnstileError] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  useEffect(() => {
    if (!siteKey) return;
    let cancelled = false;

    const renderWidget = () => {
      if (cancelled || !window.turnstile || !widgetContainerRef.current || widgetIdRef.current != null) return;
      try {
        widgetIdRef.current = window.turnstile.render(widgetContainerRef.current, {
          sitekey: siteKey,
          size: 'flexible',
          theme: 'outline',
          callback: (token: string) => {
            setTurnstileToken(token);
            setTurnstileError(false);
          },
          'error-callback': () => {
            setTurnstileError(true);
            setTurnstileToken('');
          },
          'expired-callback': () => setTurnstileToken(''),
          'timeout-callback': () => {
            setTurnstileError(true);
            setTurnstileToken('');
          },
        });
      } catch {
        setTurnstileError(true);
      }
    };
    renderWidgetRef.current = renderWidget;

    const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
    if (window.turnstile) {
      renderWidget();
      return () => { cancelled = true; };
    }
    const existing = document.querySelector(`script[src^="${SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', renderWidget);
      return () => { cancelled = true; existing.removeEventListener('load', renderWidget); };
    }
    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onerror = () => { if (!cancelled) setTurnstileError(true); };
    script.onload = renderWidget;
    document.head.appendChild(script);
    return () => { cancelled = true; };
  }, [siteKey]);

  const handleTurnstileRetry = () => {
    setTurnstileError(false);
    setTurnstileToken('');
    if (window.turnstile && widgetIdRef.current != null) {
      try { window.turnstile.remove(widgetIdRef.current); } catch { /* ignore */ }
    }
    widgetIdRef.current = null;
    renderWidgetRef.current?.();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validar que las contraseñas coincidan
    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden');
      return;
    }

    // Validar longitud mínima de contraseña
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres');
      return;
    }

    // Turnstile: si el widget está configurado, no enviar sin token.
    if (siteKey && !turnstileToken) {
      setError('No se pudo completar la verificación de seguridad. Reintentá o recargá la página.');
      return;
    }

    setLoading(true);

    try {
      const result = await register({
        email,
        password,
        name: name || undefined,
        turnstileToken: siteKey ? turnstileToken : undefined,
        website: honeypot || undefined,
      });

      if (result.success) {
        trackVisitor({ event: 'register_complete', path: '/register', metadata: { method: 'email' } });
        const target = `/login?sent=1&email=${encodeURIComponent(email)}`;
        router.push(target);
        router.refresh();
        return;
      } else {
        setError(result.error || 'Error al registrarse');
        setLoading(false);
      }
    } catch (err) {
      console.error('Register error:', err);
      setError('Error al conectar con el servidor');
      setLoading(false);
    }
  };


  return (
    <main className="public-page bg-gradient-to-br from-purple-600 to-purple-800 px-4 py-6 md:flex md:items-center md:justify-center md:px-4 md:py-12">
      <div className="mx-auto w-full max-w-md">
        <div className="public-card p-6 sm:p-8">
          {/* Header */}
          <div className="mb-7 text-center md:mb-8">
            <div className="flex items-center justify-center gap-0 mb-4">
              <Image src="/logo-icon.png" alt="Jahatelo" width={64} height={64} className="h-14 w-14 object-contain md:h-16 md:w-16" />
              <Image
                src="/logo-text-gradient.png"
                alt="Jahatelo"
                width={160}
                height={36}
                className="-ml-0.5 h-8 w-auto object-contain md:h-9"
              />
            </div>
            <h1 className="mb-1 text-2xl font-bold text-slate-900 md:mb-2 md:font-semibold">
              Crear cuenta
            </h1>
            <p className="text-sm text-slate-600 md:text-base">
              Creá tu cuenta con email o Google
            </p>
          </div>

          {/* Error message */}
          {error && (
            <div id="register-error" role="alert" className="public-status public-status-error mb-5 md:mb-6">
              <p className="text-sm text-red-600">
                {error}
              </p>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="name"
                className="block text-sm font-medium text-slate-700 mb-2"
              >
                Nick (opcional)
              </label>
              <input
                id="name"
                type="text"
                autoComplete="nickname"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-4 py-3.5 text-gray-900 transition-all focus:border-transparent focus:ring-2 focus:ring-purple-600 md:rounded-lg md:py-3"
                placeholder="Tu nick"
              />
            </div>

            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-slate-700 mb-2"
              >
                Email *
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                aria-describedby={error ? 'register-error' : undefined}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-4 py-3.5 text-gray-900 transition-all focus:border-transparent focus:ring-2 focus:ring-purple-600 md:rounded-lg md:py-3"
                placeholder="tu@email.com"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-slate-700 mb-2"
              >
                Contraseña *
              </label>
              <input
                id="password"
                type="password"
                autoComplete="new-password"
                aria-describedby={error ? 'register-error' : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="w-full rounded-xl border border-slate-300 px-4 py-3.5 text-gray-900 transition-all focus:border-transparent focus:ring-2 focus:ring-purple-600 md:rounded-lg md:py-3"
                placeholder="••••••••"
              />
              <p className="mt-1 text-xs text-slate-500">Mínimo 6 caracteres</p>
            </div>

            <div>
              <label
                htmlFor="confirmPassword"
                className="block text-sm font-medium text-slate-700 mb-2"
              >
                Confirmar contraseña *
              </label>
              <input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={6}
                className="w-full rounded-xl border border-slate-300 px-4 py-3.5 text-gray-900 transition-all focus:border-transparent focus:ring-2 focus:ring-purple-600 md:rounded-lg md:py-3"
                placeholder="••••••••"
              />
            </div>

            {/* Honeypot (anti-bot): oculto para humanos, los bots lo llenan */}
            <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', top: '-9999px' }}>
              <label htmlFor="website">Sitio web</label>
              <input
                id="website"
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            {/* Cloudflare Turnstile */}
            {siteKey && (
              <div>
                <div ref={widgetContainerRef} className="flex min-h-[65px] justify-center" />
                {turnstileError && (
                  <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2">
                    <p className="text-xs text-amber-800">
                      No pudimos verificar que sos humano. Reintentá o desactivá el bloqueador de publicidad.
                    </p>
                    <button
                      type="button"
                      onClick={handleTurnstileRetry}
                      className="shrink-0 text-xs font-semibold text-amber-900 underline"
                    >
                      Reintentar
                    </button>
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || (Boolean(siteKey) && !turnstileToken)}
              className="w-full rounded-xl bg-purple-600 px-4 py-3.5 font-semibold text-white transition-colors hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50 md:rounded-lg md:py-3 md:font-medium"
            >
              {loading ? 'Creando cuenta...' : 'Crear cuenta'}
            </button>
          </form>

          {/* Social Login */}
          <div className="mt-6">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="bg-white px-3 text-slate-400">o continuá con</span>
              </div>
            </div>
            <div className="mt-4 space-y-3">
              <GoogleLoginButton
                onSuccess={async () => {
                  await refreshUser();
                  const target = redirect || '/';
                  router.push(target);
                  router.refresh();
                }}
                onError={(msg) => setError(msg)}
              />
            </div>
          </div>


          {/* Footer */}
          <div className="mt-8 space-y-4 text-center">
            <p className="text-sm text-slate-600">
              ¿Ya tienes una cuenta?{' '}
              <Link
                href="/login"
                className="text-purple-600 hover:text-purple-700 font-medium"
              >
                Inicia sesión aquí
              </Link>
            </p>
            <Link
              href="/"
              className="block text-sm text-purple-600 hover:text-purple-700 font-medium"
            >
              ← Volver al inicio
            </Link>
          </div>
        </div>

        {/* Terms note */}
        <p className="mt-4 text-xs text-white/70 text-center px-4">
          Al crear una cuenta, aceptas nuestros{' '}
          <Link href="/terminos" className="underline hover:text-white">
            Términos y Condiciones
          </Link>
          {' '}y{' '}
          <Link href="/privacidad" className="underline hover:text-white">
            Política de Privacidad
          </Link>
        </p>
      </div>
    </main>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-purple-600 to-purple-800 flex items-center justify-center">
        <div className="text-white">Cargando...</div>
      </div>
    }>
      <RegisterForm />
    </Suspense>
  );
}
