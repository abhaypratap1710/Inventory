import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { LockAcquisitionError } from "./redis-lock";

export class AppError extends Error {
  constructor(
    public readonly message: string,
    public readonly statusCode: number,
    public readonly code?: string
  ) {
    super(message);
    this.name = "AppError";
  }
}

export class InsufficientStockError extends AppError {
  constructor(available: number, requested: number) {
    super(
      `Insufficient stock. Requested: ${requested}, Available: ${available}`,
      409,
      "INSUFFICIENT_STOCK"
    );
  }
}

export class ReservationExpiredError extends AppError {
  constructor(id: string) {
    super(`Reservation ${id} has expired`, 410, "RESERVATION_EXPIRED");
  }
}

export class ReservationNotFoundError extends AppError {
  constructor(id: string) {
    super(`Reservation ${id} not found`, 404, "RESERVATION_NOT_FOUND");
  }
}

export class InvalidStatusTransitionError extends AppError {
  constructor(from: string, to: string) {
    super(
      `Cannot transition reservation from '${from}' to '${to}'`,
      422,
      "INVALID_STATUS_TRANSITION"
    );
  }
}

/**
 * Centralized error handler for API routes.
 * Converts known error types to structured JSON responses.
 */
export function handleApiError(error: unknown): NextResponse {
  console.error("[API Error]", error);

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Validation failed",
        code: "VALIDATION_ERROR",
        details: error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  if (error instanceof LockAcquisitionError) {
    return NextResponse.json(
      {
        error: "Resource is temporarily locked. Please retry in a moment.",
        code: "LOCK_ACQUISITION_FAILED",
      },
      { status: 503 }
    );
  }

  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: error.message,
        code: error.code,
      },
      { status: error.statusCode }
    );
  }

  // Unknown error
  return NextResponse.json(
    {
      error: "An unexpected error occurred",
      code: "INTERNAL_SERVER_ERROR",
    },
    { status: 500 }
  );
}

/**
 * Wrap an API handler with consistent error handling
 */
export function withErrorHandling(
  handler: (req: Request, ctx?: unknown) => Promise<NextResponse>
) {
  return async (req: Request, ctx?: unknown): Promise<NextResponse> => {
    try {
      return await handler(req, ctx);
    } catch (error) {
      return handleApiError(error);
    }
  };
}
