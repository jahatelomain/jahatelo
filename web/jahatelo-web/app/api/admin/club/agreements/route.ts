import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { UNAUTHORIZED_MESSAGE, FORBIDDEN_MESSAGE } from '@/lib/authHelpers';

// GET /api/admin/club/agreements — Lista todos los acuerdos Club (solo SUPERADMIN)
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: UNAUTHORIZED_MESSAGE }, { status: 401 });
    if (user.role !== 'SUPERADMIN') return NextResponse.json({ error: FORBIDDEN_MESSAGE }, { status: 403 });

    const agreements = await prisma.motelDiscountAgreement.findMany({
      include: {
        motel: { select: { id: true, name: true, city: true, plan: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json(agreements);
  } catch (error) {
    console.error('Error listing club agreements:', error);
    return NextResponse.json({ error: 'Error al listar acuerdos' }, { status: 500 });
  }
}

// POST /api/admin/club/agreements — Crea o actualiza acuerdo Club para un motel
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: UNAUTHORIZED_MESSAGE }, { status: 401 });
    if (user.role !== 'SUPERADMIN') return NextResponse.json({ error: FORBIDDEN_MESSAGE }, { status: 403 });

    const body = await request.json();
    const { motelId, discountType, discountValue, benefitSummary, extraBenefit, validFrom, validUntil, agreedPlanPrice, originalPlanPrice, notes } = body;

    if (!motelId || !benefitSummary) {
      return NextResponse.json({ error: 'motelId y benefitSummary son obligatorios' }, { status: 400 });
    }

    // Upsert: crea o actualiza acuerdo para el motel
    const agreement = await prisma.motelDiscountAgreement.upsert({
      where: { motelId },
      create: {
        motelId,
        discountType: discountType ?? 'PERCENTAGE_TOTAL',
        discountValue: discountValue ?? 30,
        benefitSummary,
        extraBenefit: extraBenefit ?? null,
        validFrom: validFrom ? new Date(validFrom) : new Date(),
        validUntil: validUntil ? new Date(validUntil) : null,
        agreedPlanPrice: agreedPlanPrice ?? null,
        originalPlanPrice: originalPlanPrice ?? null,
        notes: notes ?? null,
        createdBy: user.id,
      },
      update: {
        discountType: discountType ?? 'PERCENTAGE_TOTAL',
        discountValue: discountValue ?? 30,
        benefitSummary,
        extraBenefit: extraBenefit ?? null,
        validFrom: validFrom ? new Date(validFrom) : undefined,
        validUntil: validUntil ? new Date(validUntil) : null,
        agreedPlanPrice: agreedPlanPrice ?? null,
        originalPlanPrice: originalPlanPrice ?? null,
        notes: notes ?? null,
      },
    });

    // Actualizar campo cacheado en Motel para evitar joins en listados
    await prisma.motel.update({
      where: { id: motelId },
      data: { clubBenefitSummary: benefitSummary },
    });

    return NextResponse.json(agreement);
  } catch (error) {
    console.error('Error creating/updating club agreement:', error);
    return NextResponse.json({ error: 'Error al guardar acuerdo' }, { status: 500 });
  }
}