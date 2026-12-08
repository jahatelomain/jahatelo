import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// GET /api/public/motels/[id]/club — Retorna beneficio Club público de un motel (sin auth)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: motelId } = await params;

    const agreement = await prisma.motelDiscountAgreement.findFirst({
      where: {
        motelId,
        isActive: true,
        validFrom: { lte: new Date() },
        OR: [
          { validUntil: null },
          { validUntil: { gte: new Date() } },
        ],
      },
      select: {
        discountType: true,
        discountValue: true,
        benefitSummary: true,
        extraBenefit: true,
      },
    });

    if (!agreement) {
      return NextResponse.json({ hasClubBenefit: false, benefit: null });
    }

    return NextResponse.json({
      hasClubBenefit: true,
      benefit: {
        discountType: agreement.discountType,
        discountValue: agreement.discountValue,
        summary: agreement.benefitSummary,
        extraBenefit: agreement.extraBenefit,
      },
    });
  } catch (error) {
    console.error('Error fetching motel club benefit:', error);
    return NextResponse.json({ error: 'Error al obtener beneficio' }, { status: 500 });
  }
}