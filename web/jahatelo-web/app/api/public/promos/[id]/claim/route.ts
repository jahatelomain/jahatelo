import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { ClaimPromoCodeSchema } from '@/lib/validations/schemas';
import { logAuditEvent } from '@/lib/audit';
import { getCurrentUser } from '@/lib/auth';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CLUB_MAX_DISTANCE_METERS = 200;

function generateCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

function getPeriodStart(period: string | null): Date | null {
  const now = new Date();
  if (period === 'WEEKLY') {
    const start = new Date(now);
    start.setDate(now.getDate() - now.getDay());
    start.setHours(0, 0, 0, 0);
    return start;
  }
  if (period === 'MONTHLY') {
    return new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
  }
  return null;
}

/**
 * Calcula distancia en metros entre dos coordenadas usando fórmula haversine.
 */
function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000; // Radio terrestre en metros
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// POST /api/public/promos/[id]/claim
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: promoId } = await params;

    const body = await request.json();
    const validated = ClaimPromoCodeSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json({ error: 'Datos inválidos', details: validated.error.issues }, { status: 400 });
    }
    const { deviceId } = validated.data;

    // Extraer lat/lng opcionales del body (para validación Club)
    const lat = typeof body.lat === 'number' ? body.lat : null;
    const lng = typeof body.lng === 'number' ? body.lng : null;

    // Serializa los reclamos de una misma promoción. Así la comprobación del
    // cupo y la creación forman una sola operación incluso con varias instancias.
    return await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${promoId}))`;

      const promo = await tx.promo.findUnique({
        where: { id: promoId },
        include: {
          motel: {
            select: {
              id: true,
              latitude: true,
              longitude: true,
              discountAgreement: {
                select: {
                  isActive: true,
                  discountType: true,
                  discountValue: true,
                  benefitSummary: true,
                  validFrom: true,
                  validUntil: true,
                },
              },
            },
          },
        },
      });

      if (!promo || !promo.isActive) {
        return NextResponse.json({ error: 'Esta promoción ya no está vigente' }, { status: 404 });
      }

      const now = new Date();
      if ((promo.validFrom && new Date(promo.validFrom) > now) || (promo.validUntil && new Date(promo.validUntil) < now)) {
        return NextResponse.json({ error: 'Esta promoción ya no está vigente' }, { status: 404 });
      }

      if (!promo.hasPromoCode) {
        return NextResponse.json({ error: 'Esta promoción no tiene códigos disponibles' }, { status: 400 });
      }

      // ============================================
      // JAHATELO CLUB: Validaciones adicionales
      // ============================================
      const agreement = promo.motel.discountAgreement;
      const isClubPromo = agreement !== null && agreement.isActive;
      let clubUserId: string | null = null;
      let clubBenefitResponse: {
        hasClubBenefit: boolean;
        discountType?: string;
        discountValue?: number;
        benefitSummary?: string;
      } = { hasClubBenefit: false };

      if (isClubPromo) {
        // Verificar vigencia temporal del acuerdo
        const agreementValidFrom = new Date(agreement.validFrom);
        const agreementValidUntil = agreement.validUntil ? new Date(agreement.validUntil) : null;
        if (now < agreementValidFrom || (agreementValidUntil && now > agreementValidUntil)) {
          // Acuerdo fuera de vigencia: tratar como promo no-Club
          // (no bloquear, simplemente no aplicar beneficio Club)
        } else {
          // 1. Exigir usuario autenticado
          const user = await getCurrentUser();
          if (!user) {
            return NextResponse.json(
              { error: 'Debes iniciar sesión para acceder al beneficio Jahatelo Club' },
              { status: 401 }
            );
          }
          clubUserId = user.id;

          // 2. Verificar suscripción activa
          const subscription = await tx.userSubscription.findUnique({
            where: { userId: user.id },
            select: { status: true, expiresAt: true },
          });

          const isSubActive =
            subscription?.status === 'ACTIVE' &&
            (!subscription.expiresAt || new Date(subscription.expiresAt) > now);

          if (!isSubActive) {
            return NextResponse.json(
              { error: 'Necesitas una suscripción Jahatelo Club activa para este beneficio' },
              { status: 403 }
            );
          }

          // 3. Validar geolocalización
          if (lat === null || lng === null) {
            return NextResponse.json(
              { error: 'Se requiere tu ubicación para validar el beneficio Club' },
              { status: 400 }
            );
          }

          const motelLat = promo.motel.latitude;
          const motelLng = promo.motel.longitude;

          if (motelLat === null || motelLng === null) {
            return NextResponse.json(
              { error: 'No se pudo verificar la ubicación del motel' },
              { status: 400 }
            );
          }

          const distanceMeters = haversineDistanceMeters(lat, lng, motelLat, motelLng);
          if (distanceMeters > CLUB_MAX_DISTANCE_METERS) {
            return NextResponse.json(
              { error: 'Debes estar cerca del motel para canjear este beneficio Club' },
              { status: 403 }
            );
          }

          // Todo OK: preparar datos de respuesta Club
          clubBenefitResponse = {
            hasClubBenefit: true,
            discountType: agreement.discountType,
            discountValue: agreement.discountValue,
            benefitSummary: agreement.benefitSummary,
          };
        }
      }

      // Idempotent: return existing PENDING code for this device
      // Para Club, también considerar userId en la búsqueda idempotente
      const existingWhere: Record<string, unknown> = { promoId, deviceId, status: 'PENDING' };
      if (clubUserId) {
        existingWhere.userId = clubUserId;
      }
      const existing = await tx.promoCode.findFirst({ where: existingWhere });
      if (existing) {
        return NextResponse.json({
          code: existing.code,
          promoTitle: promo.title,
          promoDescription: promo.description,
          promoImageUrl: promo.imageUrl,
          promoValidUntil: promo.validUntil,
          ...clubBenefitResponse,
        });
      }

      // Check codeRepeatRule against USED codes for this deviceId
      if (promo.codeRepeatRule && promo.codeRepeatRule !== 'NEVER') {
        const repeatPeriodStart = getPeriodStart(
          promo.codeRepeatRule === 'DAILY' ? null :
          promo.codeRepeatRule === 'WEEKLY' ? 'WEEKLY' :
          'MONTHLY'
        );

        let usedInPeriod: number;
        if (promo.codeRepeatRule === 'DAILY') {
          const startOfDay = new Date(now);
          startOfDay.setHours(0, 0, 0, 0);
          usedInPeriod = await tx.promoCode.count({
            where: { promoId, deviceId, status: 'USED', redeemedAt: { gte: startOfDay } },
          });
        } else if (repeatPeriodStart) {
          usedInPeriod = await tx.promoCode.count({
            where: { promoId, deviceId, status: 'USED', redeemedAt: { gte: repeatPeriodStart } },
          });
        } else {
          usedInPeriod = 0;
        }

        if (usedInPeriod > 0) {
          return NextResponse.json({ error: 'Ya utilizaste tu código en este período' }, { status: 400 });
        }
      } else if (promo.codeRepeatRule === 'NEVER') {
        // Never allow re-claim after USED
        const hasUsed = await tx.promoCode.count({
          where: { promoId, deviceId, status: 'USED' },
        });
        if (hasUsed > 0) {
          return NextResponse.json({ error: 'Ya utilizaste tu código para esta promoción' }, { status: 400 });
        }
      }

      // Check global code limit
      if (promo.codeLimit !== null && promo.codeLimit !== undefined) {
        const limitPeriodStart = getPeriodStart(promo.codeLimitPeriod ?? null);
        const usedCount = await tx.promoCode.count({
          where: {
            promoId,
            ...(limitPeriodStart ? { createdAt: { gte: limitPeriodStart } } : {}),
          },
        });
        if (usedCount >= promo.codeLimit) {
          return NextResponse.json({ error: 'Esta promo ya no tiene códigos disponibles' }, { status: 400 });
        }
      }

      // Generate unique code with retry
      let code = '';
      for (let attempt = 0; attempt < 10; attempt++) {
        const candidate = generateCode();
        const collision = await tx.promoCode.findUnique({ where: { code: candidate } });
        if (!collision) {
          code = candidate;
          break;
        }
      }
      if (!code) {
        return NextResponse.json({ error: 'Error al generar código, intente nuevamente' }, { status: 500 });
      }

      const promoCode = await tx.promoCode.create({
        data: {
          promoId,
          code,
          deviceId,
          status: 'PENDING',
          ...(clubUserId ? { userId: clubUserId } : {}),
        },
      });

      await logAuditEvent({
        action: 'CLAIM',
        entityType: 'PromoCode',
        entityId: promoCode.id,
        metadata: {
          promoId,
          deviceId: deviceId.slice(0, 8),
          code: promoCode.code,
          ...(clubUserId ? { userId: clubUserId, isClub: true } : {}),
        },
      });

      return NextResponse.json({
        code: promoCode.code,
        promoTitle: promo.title,
        promoDescription: promo.description,
        promoImageUrl: promo.imageUrl,
        promoValidUntil: promo.validUntil,
        ...clubBenefitResponse,
      });
    }, { isolationLevel: 'Serializable' });
  } catch (error) {
    console.error('Error claiming promo code:', error);
    return NextResponse.json({ error: 'Error al obtener código' }, { status: 500 });
  }
}