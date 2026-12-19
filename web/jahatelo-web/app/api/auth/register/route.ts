import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/password';
import { RegisterSchema } from '@/lib/validations/schemas';
import { sanitizeText } from '@/lib/sanitize';
import { createEmailVerificationToken } from '@/lib/emailVerification';
import { sendEmail } from '@/lib/email';
import { enforceAuthRateLimit } from '@/lib/authRateLimit';
import { verifyTurnstileToken } from '@/lib/turnstile';
import { z } from 'zod';
import logger from '@/lib/logger';

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json();

    // Honeypot: campo oculto que los humanos dejan vacío; los bots lo llenan.
    const honeypot =
      typeof (rawBody as Record<string, unknown>)?.website === 'string'
        ? (rawBody as Record<string, string>).website.trim()
        : '';
    if (honeypot) {
      logger.warn({ message: 'Register blocked by honeypot' });
      return NextResponse.json({ error: 'Datos inválidos' }, { status: 400 });
    }

    // Rate limit por email y por IP (antes de parsear y hashear).
    const emailForLimit =
      typeof rawBody?.email === 'string' ? rawBody.email : 'anon';
    const rateLimitError = await enforceAuthRateLimit(
      request,
      'web-register',
      emailForLimit,
      5
    );
    if (rateLimitError) return rateLimitError;

    // Validación con Zod (ya incluye validación de password fuerte)
    const validated = RegisterSchema.parse(rawBody);
    const { email, password, name, telefono, phone } = validated;

    // Sanitizar nombre
    const sanitizedName = name ? sanitizeText(name) : null;

    // Verificar que el email no exista
    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'El email ya está registrado' },
        { status: 409 }
      );
    }

    // Cloudflare Turnstile (anti-bot). Si no hay secret configurada, el
    // registro funciona sin verificación (fail-open) y se loguea el error.
    const turnstileSecret = process.env.TURNSTILE_SECRET_KEY;
    if (turnstileSecret) {
      const turnstileToken =
        typeof rawBody?.turnstileToken === 'string' ? rawBody.turnstileToken : '';
      const remoteip =
        request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null;
      const result = await verifyTurnstileToken(
        turnstileToken,
        remoteip,
        turnstileSecret
      );
      if (result === 'invalid') {
        logger.warn({ message: 'Register rejected by Turnstile', email });
        return NextResponse.json(
          {
            error:
              'Verificación de seguridad fallida. Recargá la página e intentá de nuevo.',
          },
          { status: 400 }
        );
      }
      if (result === 'misconfigured') {
        logger.error({
          message:
            'Turnstile mal configurado (secret inválida o error de red) — se permite registro sin verificación',
        });
      }
    }

    // Hashear password
    const passwordHash = await hashPassword(password);

    // Crear usuario (por defecto USER). isActive: false → la cuenta se
    // activa recién al verificar el email (ver /api/auth/email/verify).
    const user = await prisma.user.create({
      data: {
        email: email.toLowerCase().trim(),
        passwordHash,
        name: sanitizedName,
        phone: telefono || phone || null,
        role: 'USER',
        isActive: false,
        isEmailVerified: false,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        phone: true,
        isEmailVerified: true,
      },
    });

    // Enviar email de verificación (no bloquear el registro si falla)
    let emailVerificationSent = false;
    try {
      const token = await createEmailVerificationToken(user.email);
      const baseUrl = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
      const verifyUrl = `${baseUrl}/api/auth/email/verify?token=${encodeURIComponent(token)}`;
      const subject = 'Verifica tu correo - Jahatelo';
      const html = `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #111;">
          <h2>Verifica tu correo</h2>
          <p>${user.name || 'Hola'}, gracias por registrarte en Jahatelo.</p>
          <p>Para activar tu cuenta, hacé clic en el siguiente botón:</p>
          <p>
            <a href="${verifyUrl}" style="display:inline-block;background:#6d28d9;color:#fff;text-decoration:none;padding:12px 18px;border-radius:8px;">
              Verificar correo
            </a>
          </p>
          <p>Si no solicitaste esto, podés ignorar este mensaje.</p>
        </div>
      `;
      const text = `Verifica tu correo: ${verifyUrl}`;
      await sendEmail({ to: user.email, subject, html, text });
      emailVerificationSent = true;
    } catch (err) {
      logger.error({ message: 'Email verification send error', error: err instanceof Error ? err.message : String(err) });
    }

    return NextResponse.json({ user, emailVerificationSent, autoLogin: false }, { status: 201 });
  } catch (error) {
    // Errores de validación Zod
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: 'Datos inválidos',
          details: error.issues.map((e) => ({ field: e.path.join('.'), message: e.message }))
        },
        { status: 400 }
      );
    }

    logger.error({ message: 'Register error', error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { error: 'Error al crear usuario' },
      { status: 500 }
    );
  }
}
