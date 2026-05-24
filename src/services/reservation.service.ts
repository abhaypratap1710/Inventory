/**
 * Reservation Service
 *
 * Core business logic for creating, confirming, and releasing reservations.
 *
 * CONCURRENCY STRATEGY:
 * ─────────────────────
 * We use a two-layer approach:
 *
 * 1. Redis Distributed Lock (outer layer):
 *    - Acquired BEFORE the DB transaction for key `inventory:{productId}:{warehouseId}`
 *    - Prevents multiple requests from entering the critical section simultaneously
 *    - If lock cannot be acquired → HTTP 503 (retry)
 *
 * 2. Prisma Interactive Transaction with Optimistic Check (inner layer):
 *    - Inside the transaction, we re-read inventory with the latest data
 *    - If stock is insufficient → rollback → HTTP 409
 *    - If stock is sufficient → increment reservedUnits atomically
 *    - This provides defense-in-depth even if Redis lock fails
 *
 * This dual-layer approach ensures:
 * - Two simultaneous requests for the last unit: one gets the lock, the other waits
 * - The one that gets the lock acquires stock and commits
 * - The second request tries after lock release, finds stock=0, returns 409
 */

import prisma from "@/lib/prisma";
import { withLock } from "@/lib/redis-lock";
import {
  InsufficientStockError,
  InvalidStatusTransitionError,
  ReservationExpiredError,
  ReservationNotFoundError,
} from "@/lib/errors";
import type { CreateReservationInput, ReservationWithDetails } from "@/lib/validations";

const RESERVATION_TTL_MINUTES = parseInt(
  process.env.RESERVATION_TTL_MINUTES || "10",
  10
);

function serializeReservation(reservation: {
  id: string;
  productId: string;
  warehouseId: string;
  quantity: number;
  status: string;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
  product: { id: string; name: string; description: string | null; sku: string | null; imageUrl: string | null };
  warehouse: { id: string; name: string; location: string };
}): ReservationWithDetails {
  return {
    ...reservation,
    status: reservation.status as ReservationWithDetails["status"],
    expiresAt: reservation.expiresAt.toISOString(),
    createdAt: reservation.createdAt.toISOString(),
    updatedAt: reservation.updatedAt.toISOString(),
  };
}

/**
 * Create a new reservation with concurrency-safe stock locking.
 */
export async function createReservation(
  input: CreateReservationInput
): Promise<ReservationWithDetails> {
  const lockKey = `inventory:${input.productId}:${input.warehouseId}`;

  return await withLock(lockKey, async () => {
    return await prisma.$transaction(async (tx) => {
      // 1. Lock the inventory row and get current state
      // Using raw SQL for SELECT FOR UPDATE (row-level lock within transaction)
      const inventoryRows = await tx.$queryRaw<
        Array<{
          id: string;
          total_units: number;
          reserved_units: number;
        }>
      >`
        SELECT id, "totalUnits" as total_units, "reservedUnits" as reserved_units
        FROM inventory
        WHERE "productId" = ${input.productId}
          AND "warehouseId" = ${input.warehouseId}
        FOR UPDATE
      `;

      if (inventoryRows.length === 0) {
        throw new InsufficientStockError(0, input.quantity);
      }

      const inventory = inventoryRows[0];
      const available = inventory.total_units - inventory.reserved_units;

      // 2. Check available stock
      if (available < input.quantity) {
        throw new InsufficientStockError(available, input.quantity);
      }

      // 3. Atomically increment reservedUnits
      await tx.inventory.update({
        where: { id: inventory.id },
        data: {
          reservedUnits: { increment: input.quantity },
        },
      });

      // 4. Create the reservation record
      const expiresAt = new Date(
        Date.now() + RESERVATION_TTL_MINUTES * 60 * 1000
      );

      const reservation = await tx.reservation.create({
        data: {
          productId: input.productId,
          warehouseId: input.warehouseId,
          quantity: input.quantity,
          status: "pending",
          expiresAt,
        },
        include: {
          product: {
            select: { id: true, name: true, description: true, sku: true, imageUrl: true },
          },
          warehouse: {
            select: { id: true, name: true, location: true },
          },
        },
      });

      return serializeReservation(reservation);
    });
  });
}

/**
 * Confirm a reservation (simulate successful payment).
 * - Decrements totalUnits (permanent stock deduction)
 * - Decrements reservedUnits (releases the hold)
 * - Marks reservation as confirmed
 * - Returns 410 if expired
 */
export async function confirmReservation(
  id: string
): Promise<ReservationWithDetails> {
  return await prisma.$transaction(async (tx) => {
    // Lock the reservation row
    const reservations = await tx.$queryRaw<
      Array<{ id: string; status: string; quantity: number; product_id: string; warehouse_id: string; expires_at: Date }>
    >`
      SELECT id, status, quantity, "productId" as product_id, "warehouseId" as warehouse_id, "expiresAt" as expires_at
      FROM reservations
      WHERE id = ${id}
      FOR UPDATE
    `;

    if (reservations.length === 0) {
      throw new ReservationNotFoundError(id);
    }

    const reservation = reservations[0];

    if (reservation.status === "expired") {
      throw new ReservationExpiredError(id);
    }

    if (reservation.status !== "pending") {
      throw new InvalidStatusTransitionError(reservation.status, "confirmed");
    }

    // Check if expired by time (might not have been processed by expiry worker yet)
    if (new Date() > reservation.expires_at) {
      // Expire it and release units
      await tx.reservation.update({
        where: { id },
        data: { status: "expired" },
      });
      await tx.inventory.updateMany({
        where: {
          productId: reservation.product_id,
          warehouseId: reservation.warehouse_id,
        },
        data: { reservedUnits: { decrement: reservation.quantity } },
      });
      throw new ReservationExpiredError(id);
    }

    // Permanently deduct from totalUnits and release reservedUnits
    await tx.inventory.updateMany({
      where: {
        productId: reservation.product_id,
        warehouseId: reservation.warehouse_id,
      },
      data: {
        totalUnits: { decrement: reservation.quantity },
        reservedUnits: { decrement: reservation.quantity },
      },
    });

    const updated = await tx.reservation.update({
      where: { id },
      data: { status: "confirmed" },
      include: {
        product: {
          select: { id: true, name: true, description: true, sku: true, imageUrl: true },
        },
        warehouse: {
          select: { id: true, name: true, location: true },
        },
      },
    });

    return serializeReservation(updated);
  });
}

/**
 * Release a reservation (cancel / payment failed).
 * - Decrements reservedUnits (releases the hold)
 * - Marks reservation as released
 */
export async function releaseReservation(
  id: string
): Promise<ReservationWithDetails> {
  return await prisma.$transaction(async (tx) => {
    const reservations = await tx.$queryRaw<
      Array<{ id: string; status: string; quantity: number; product_id: string; warehouse_id: string }>
    >`
      SELECT id, status, quantity, "productId" as product_id, "warehouseId" as warehouse_id
      FROM reservations
      WHERE id = ${id}
      FOR UPDATE
    `;

    if (reservations.length === 0) {
      throw new ReservationNotFoundError(id);
    }

    const reservation = reservations[0];

    if (reservation.status !== "pending") {
      throw new InvalidStatusTransitionError(reservation.status, "released");
    }

    await tx.inventory.updateMany({
      where: {
        productId: reservation.product_id,
        warehouseId: reservation.warehouse_id,
      },
      data: { reservedUnits: { decrement: reservation.quantity } },
    });

    const updated = await tx.reservation.update({
      where: { id },
      data: { status: "released" },
      include: {
        product: {
          select: { id: true, name: true, description: true, sku: true, imageUrl: true },
        },
        warehouse: {
          select: { id: true, name: true, location: true },
        },
      },
    });

    return serializeReservation(updated);
  });
}

/**
 * Expiry worker: find and expire all pending reservations past their expiresAt.
 * Called by the Vercel Cron Job (or manual trigger).
 */
export async function processExpiredReservations(): Promise<{
  expired: number;
}> {
  const now = new Date();

  // Find all pending reservations that have expired
  const expiredReservations = await prisma.reservation.findMany({
    where: {
      status: "pending",
      expiresAt: { lt: now },
    },
    select: {
      id: true,
      productId: true,
      warehouseId: true,
      quantity: true,
    },
  });

  if (expiredReservations.length === 0) {
    return { expired: 0 };
  }

  // Process each in a transaction to release units
  let expired = 0;
  for (const res of expiredReservations) {
    try {
      await prisma.$transaction(async (tx) => {
        // Re-check status with lock to prevent double-processing
        const current = await tx.$queryRaw<Array<{ status: string }>>`
          SELECT status FROM reservations WHERE id = ${res.id} FOR UPDATE
        `;

        if (current.length === 0 || current[0].status !== "pending") {
          return; // Already processed by another worker
        }

        await tx.inventory.updateMany({
          where: { productId: res.productId, warehouseId: res.warehouseId },
          data: { reservedUnits: { decrement: res.quantity } },
        });

        await tx.reservation.update({
          where: { id: res.id },
          data: { status: "expired" },
        });

        expired++;
      });
    } catch (err) {
      console.error(`Failed to expire reservation ${res.id}:`, err);
    }
  }

  return { expired };
}

/**
 * Get a single reservation by ID.
 */
export async function getReservation(id: string): Promise<ReservationWithDetails> {
  const reservation = await prisma.reservation.findUnique({
    where: { id },
    include: {
      product: {
        select: { id: true, name: true, description: true, sku: true, imageUrl: true },
      },
      warehouse: {
        select: { id: true, name: true, location: true },
      },
    },
  });

  if (!reservation) {
    throw new ReservationNotFoundError(id);
  }

  return serializeReservation(reservation);
}
