import { z } from "zod";

// ─── Reservation Schemas ────────────────────────────────────────────────────

export const CreateReservationSchema = z.object({
  productId: z.string().min(1, "Product ID is required"),
  warehouseId: z.string().min(1, "Warehouse ID is required"),
  quantity: z
    .number()
    .int("Quantity must be a whole number")
    .positive("Quantity must be greater than 0")
    .max(1000, "Quantity cannot exceed 1000 units per reservation"),
});

export type CreateReservationInput = z.infer<typeof CreateReservationSchema>;

export const ReservationIdSchema = z.object({
  id: z.string().min(1, "Reservation ID is required"),
});

// ─── Product Schemas ─────────────────────────────────────────────────────────

export const CreateProductSchema = z.object({
  name: z.string().min(1, "Name is required").max(255),
  description: z.string().optional(),
  sku: z.string().optional(),
  imageUrl: z.string().url().optional(),
});

// ─── Warehouse Schemas ────────────────────────────────────────────────────────

export const CreateWarehouseSchema = z.object({
  name: z.string().min(1, "Name is required").max(255),
  location: z.string().min(1, "Location is required").max(500),
});

// ─── API Response Types ───────────────────────────────────────────────────────

export interface ApiError {
  error: string;
  code?: string;
  details?: unknown;
}

export interface ApiSuccess<T> {
  data: T;
  message?: string;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

// ─── Domain Types ─────────────────────────────────────────────────────────────

export type ReservationStatus = "pending" | "confirmed" | "released" | "expired";

export interface ProductWithInventory {
  id: string;
  name: string;
  description: string | null;
  sku: string | null;
  imageUrl: string | null;
  createdAt: string;
  inventory: InventoryWithWarehouse[];
}

export interface InventoryWithWarehouse {
  id: string;
  warehouseId: string;
  totalUnits: number;
  reservedUnits: number;
  availableUnits: number;
  warehouse: {
    id: string;
    name: string;
    location: string;
  };
}

export interface ReservationWithDetails {
  id: string;
  productId: string;
  warehouseId: string;
  quantity: number;
  status: ReservationStatus;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  product: {
    id: string;
    name: string;
    description: string | null;
    sku: string | null;
    imageUrl: string | null;
  };
  warehouse: {
    id: string;
    name: string;
    location: string;
  };
}
