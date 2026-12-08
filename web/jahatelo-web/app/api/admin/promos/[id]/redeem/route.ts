import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdminAccess } from '@/lib/adminAccess';
import { RedeemPromoCodeSchema } from '@/lib/validations/schemas';
import { logAuditEvent } from '@/lib/audit';

// POST /api/admin/promos/[id]/redeem
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const access = await requireAdminAccess(request, ['SUPERADMIN', 'MOTEL_ADMIN'], 'motels');
    if (access.error) return access.error;

    const { id: promoId } = await params;

    const body = await request.json();
    const validated = RedeemPromoCodeSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json({ error: 'Datos inválidos', details: validated.error.issues }, { status: 400 });
    }
    const { code, confirm } = validated.data;

    // Find the code
    const promoCode = await prisma.promoCode.findUnique({
      where: { code },
      include: {
        promo: {
          select: {
            id: true,
            title: true,
            description: true,
            imageUrl: true,
            isActive: true,
            validFrom: true,
            validUntil: true,
            motelId: true,
          },
        },
      },
    });

    if (!promoCode) {
      return NextResponse.json({ valid: false, reason: 'INVALID_CODE' });
    }

    // Verify the code belongs to this promo
    if (promoCode.promoId !== promoId) {
      return NextResponse.json({ valid: false, reason: 'WRONG_PROMO' });
    }

    // MOTEL_ADMIN scope check
    if (access.user?.role === 'MOTEL_ADMIN' && promoCode.promo.motelId !== access.user.motelId) {
      return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 });
    }

    if (promoCode.status === 'USED') {
      return NextResponse.json({ valid: false, reason: 'ALREADY_USED', redeemedAt: promoCode.redeemedAt });
    }

    const now = new Date();
    if (
      !promoCode.promo.isActive ||
      (promoCode.promo.validFrom && new Date(promoCode.promo.validFrom) > now) ||
      (promoCode.promo.validUntil && new Date(promoCode.promo.validUntil) < now)
    ) {
      return NextResponse.json({ valid: false, reason: 'PROMO_INACTIVE' });
    }

    if (!confirm) {
      // Just validate — return promo info
      return NextResponse.json({
        valid: true,
        codeId: promoCode.id,
        promoTitle: promoCode.promo.title,
        promoDescription: promoCode.promo.description,
        promoImageUrl: promoCode.promo.imageUrl,
      });
    }

    // Consultar acuerdo Club del motel para calcular descuento si aplica
    const clubAgreement = await prisma.motelDiscountAgreement.findFirst({
      where: {
        motelId: promoCode.promo.motelId,
        isActive: true,
        validFrom: { lte: now },
        OR: [{ validUntil: null }, { validUntil: { gte: now } }],
      },
      select: { discountType: true, discountValue: true, benefitSummary: true },
    });

    // Confirm: mark as USED irreversibly
    const redeemed = await prisma.promoCode.updateMany({
      where: { id: promoCode.id, status: 'PENDING' },
      data: { status: 'USED', redeemedAt: now, redeemedBy: access.user?.id ?? null },
    });
    if (redeemed.count !== 1) return NextResponse.json({ valid: false, reason: 'ALREADY_USED' });

    await logAuditEvent({
      userId: access.user?.id,
      action: 'REDEEM',
      entityType: 'PromoCode',
      entityId: promoCode.id,
      metadata: {
        promoId,
        motelId: promoCode.promo.motelId,
        code,
        ...(clubAgreement ? {
          isClubRedeem: true,
          discountType: clubAgreement.discountType,
          discountValue: clubAgreement.discountValue,
        } : {}),
      },
    });

    return NextResponse.json({
      valid: true,
      confirmed: true,
      ...(clubAgreement ? {
        hasClubBenefit: true,
        discountType: clubAgreement.discountType,
        discountValue: clubAgreement.discountValue,
        benefitSummary: clubAgreement.benefitSummary,
      } : {}),
    });
  } catch (error) {
    console.error('Error redeeming promo code:', error);
    return NextResponse.json({ error: 'Error al validar código' }, { status: 500 });
  }
}
