"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { toast } from "sonner";
import { v4 as uuidv4 } from "uuid";
import type {
  ProductWithInventory,
  ReservationWithDetails,
  CreateReservationInput,
} from "@/lib/validations";

// ─── API Client ───────────────────────────────────────────────────────────────

const api = axios.create({
  baseURL: "/api",
  headers: { "Content-Type": "application/json" },
});

// ─── Query Keys ───────────────────────────────────────────────────────────────

export const queryKeys = {
  products: ["products"] as const,
  warehouses: ["warehouses"] as const,
  reservation: (id: string) => ["reservation", id] as const,
};

// ─── Products ────────────────────────────────────────────────────────────────

export function useProducts() {
  return useQuery({
    queryKey: queryKeys.products,
    queryFn: async () => {
      const res = await api.get<{ data: ProductWithInventory[] }>("/products");
      return res.data.data;
    },
    refetchInterval: 15_000, // Poll every 15s for live stock updates
  });
}

// ─── Warehouses ───────────────────────────────────────────────────────────────

export function useWarehouses() {
  return useQuery({
    queryKey: queryKeys.warehouses,
    queryFn: async () => {
      const res = await api.get("/warehouses");
      return res.data.data;
    },
  });
}

// ─── Reservation ─────────────────────────────────────────────────────────────

export function useReservation(id: string) {
  return useQuery({
    queryKey: queryKeys.reservation(id),
    queryFn: async () => {
      const res = await api.get<{ data: ReservationWithDetails }>(
        `/reservations/${id}`
      );
      return res.data.data;
    },
    // Don't poll if reservation is in terminal state
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data) return 10_000;
      if (
        data.status === "confirmed" ||
        data.status === "released" ||
        data.status === "expired"
      ) {
        return false;
      }
      return 10_000;
    },
  });
}

// ─── Create Reservation ───────────────────────────────────────────────────────

export function useCreateReservation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateReservationInput) => {
      const idempotencyKey = uuidv4();
      const res = await api.post<{ data: ReservationWithDetails }>(
        "/reservations",
        input,
        {
          headers: { "Idempotency-Key": idempotencyKey },
        }
      );
      return res.data.data;
    },
    onSuccess: () => {
      // Invalidate products to show updated stock
      queryClient.invalidateQueries({ queryKey: queryKeys.products });
      toast.success("Reservation created! You have 10 minutes to complete checkout.");
    },
    onError: (error) => {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        const message = error.response?.data?.error;

        if (status === 409) {
          toast.error(`Insufficient Stock: ${message}`, {
            description: "Someone else just reserved this item. Please try a different warehouse.",
          });
        } else if (status === 503) {
          toast.error("System Busy", {
            description: "Please retry in a moment.",
          });
        } else {
          toast.error(message || "Failed to create reservation");
        }
      }
    },
  });
}

// ─── Confirm Reservation ──────────────────────────────────────────────────────

export function useConfirmReservation(reservationId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const idempotencyKey = uuidv4();
      const res = await api.post<{ data: ReservationWithDetails }>(
        `/reservations/${reservationId}/confirm`,
        {},
        { headers: { "Idempotency-Key": idempotencyKey } }
      );
      return res.data.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.reservation(reservationId), data);
      queryClient.invalidateQueries({ queryKey: queryKeys.products });
      toast.success("Purchase confirmed! Your order has been placed.");
    },
    onError: (error) => {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        const message = error.response?.data?.error;

        if (status === 410) {
          queryClient.invalidateQueries({
            queryKey: queryKeys.reservation(reservationId),
          });
          toast.error("Reservation Expired", {
            description: "Your reservation time has elapsed. Please start over.",
          });
        } else {
          toast.error(message || "Failed to confirm reservation");
        }
      }
    },
  });
}

// ─── Release Reservation ──────────────────────────────────────────────────────

export function useReleaseReservation(reservationId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const idempotencyKey = uuidv4();
      const res = await api.post<{ data: ReservationWithDetails }>(
        `/reservations/${reservationId}/release`,
        {},
        { headers: { "Idempotency-Key": idempotencyKey } }
      );
      return res.data.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.reservation(reservationId), data);
      queryClient.invalidateQueries({ queryKey: queryKeys.products });
      toast.info("Reservation cancelled. Stock has been released.");
    },
    onError: (error) => {
      if (axios.isAxiosError(error)) {
        const message = error.response?.data?.error;
        toast.error(message || "Failed to cancel reservation");
      }
    },
  });
}
