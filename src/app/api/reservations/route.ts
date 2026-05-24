import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors";
import { CreateReservationSchema } from "@/lib/validations";
import { createReservation } from "@/services/reservation.service";
import { withIdempotency, getIdempotencyKey } from "@/services/idempotency.service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const input = CreateReservationSchema.parse(body);

    // Check for idempotency key
    const idempotencyKey = getIdempotencyKey(request);

    if (idempotencyKey) {
      return await withIdempotency(
        idempotencyKey,
        "POST /api/reservations",
        async () => {
          const reservation = await createReservation(input);
          return { data: { data: reservation }, statusCode: 201 };
        }
      );
    }

    // No idempotency key — execute directly
    const reservation = await createReservation(input);
    return NextResponse.json({ data: reservation }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
