import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/errors";
import { getReservation } from "@/services/reservation.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const reservation = await getReservation(id);
    return NextResponse.json({ data: reservation });
  } catch (error) {
    return handleApiError(error);
  }
}
