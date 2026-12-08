import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { UNAUTHORIZED_MESSAGE } from '@/lib/authHelpers';

// GET /api/user/club — Verifica si el usuario autenticado tiene suscripción Club activa
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: UNAUTHORIZED_MESSAGE }, { status: 401 });
    }

    const subscription = await prisma.userSubscription.findUnique({
      where: { userId: user.id },
      select: {
        status: true,
        tier: true,
        startedAt: true,
        expiresAt: true,
        cancelledAt: true,
        lastPaymentAt: true,
      },
    });

    // Determinar si está activa considerando expiración
    let isActive = false;
    if (subscription && subscription.status === 'ACTIVE') {
      if (!subscription.expiresAt || new Date(subscription.expiresAt) > new Date()) {
        isActive = true;
      }
    }

    return NextResponse.json({
      isClubMember: isActive,
      subscription: subscription ?? null,
    });
  } catch (error) {
    console.error('Error checking club membership:', error);
    return NextResponse.json({ error: 'Error al verificar suscripción' }, { status: 500 });
  }
}