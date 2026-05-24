/**
 * Idempotency Service
 *
 * Implements the "Idempotency-Key" pattern:
 * - Client sends an `Idempotency-Key` header with each request
 * - If we've seen this key before, we return the original response
 * - This prevents duplicate side effects on network retries
 *
 * Pattern:
 * 1. Check if key exists in DB
 * 2. If yes → return cached response
 * 3. If no → execute operation, store result, return result
 */

import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";

export interface IdempotentResult {
  data: unknown;
  statusCode: number;
}

/**
 * Execute an operation with idempotency guarantee.
 * If the key has been used before, returns the original response without re-executing.
 */
export async function withIdempotency(
  key: string,
  endpoint: string,
  operation: () => Promise<IdempotentResult>
): Promise<NextResponse> {
  // 1. Check for existing record
  const existing = await prisma.idempotencyRecord.findUnique({
    where: { key: `${endpoint}:${key}` },
  });

  if (existing) {
    // Return the original response without side effects
    return NextResponse.json(existing.response, {
      status: existing.statusCode,
      headers: { "X-Idempotency-Replayed": "true" },
    });
  }

  // 2. Execute the operation
  const result = await operation();

  // 3. Store the result
  try {
    await prisma.idempotencyRecord.create({
      data: {
        key: `${endpoint}:${key}`,
        endpoint,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        response: result.data as any,
        statusCode: result.statusCode,
      },
    });
  } catch {
    // Concurrent request might have already stored it (race condition)
    // Return what we computed — this is safe, just duplicate work
    console.warn(`Idempotency key ${key} already stored by concurrent request`);
  }

  return NextResponse.json(result.data, { status: result.statusCode });
}

/**
 * Extract and validate the Idempotency-Key header from a request.
 */
export function getIdempotencyKey(request: Request): string | null {
  return request.headers.get("Idempotency-Key");
}
