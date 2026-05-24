import { NextResponse } from "next/server";
import { processExpiredReservations } from "@/services/reservation.service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Vercel Cron Job endpoint for expiring stale reservations.
 *
 * Configure in vercel.json:
 * {
 *   "crons": [{
 *     "path": "/api/cron/expire-reservations",
 *     "schedule": "* * * * *"   // every minute
 *   }]
 * }
 *
 * Protected by CRON_SECRET environment variable.
 */
export async function GET(request: Request) {
  // Verify the request is from Vercel Cron (or authorized source)
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const startTime = Date.now();

  try {
    const result = await processExpiredReservations();
    const duration = Date.now() - startTime;

    console.log(
      `[Expiry Cron] Processed ${result.expired} expired reservations in ${duration}ms`
    );

    return NextResponse.json({
      success: true,
      expired: result.expired,
      duration: `${duration}ms`,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[Expiry Cron] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
