import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors";
import { releaseReservation } from "@/services/reservation.service";
import { withIdempotency, getIdempotencyKey } from "@/services/idempotency.service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const idempotencyKey = getIdempotencyKey(request);

    if (idempotencyKey) {
      return await withIdempotency(
        idempotencyKey,
        `POST /api/reservations/${id}/release`,
        async () => {
          const reservation = await releaseReservation(id);
          return { data: { data: reservation }, statusCode: 200 };
        }
      );
    }

    const reservation = await releaseReservation(id);
    return NextResponse.json({ data: reservation });
  } catch (error) {
    return handleApiError(error);
  }
}
