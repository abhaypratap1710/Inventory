"use client";

import { useReservation, useConfirmReservation, useReleaseReservation } from "@/hooks/use-reservations";
import { CountdownTimer } from "@/components/countdown-timer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Package,
  MapPin,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  ArrowLeft,
  ShoppingBag,
  Boxes,
} from "lucide-react";
import Link from "next/link";
import { use } from "react";
import { cn } from "@/lib/utils";
import type { ReservationStatus } from "@/lib/validations";

const STATUS_CONFIG: Record<ReservationStatus, {
  label: string;
  variant: "default" | "secondary" | "destructive" | "outline";
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}> = {
  pending: {
    label: "Pending",
    variant: "outline",
    icon: Clock,
    color: "text-amber-400",
  },
  confirmed: {
    label: "Confirmed",
    variant: "secondary",
    icon: CheckCircle2,
    color: "text-emerald-400",
  },
  released: {
    label: "Cancelled",
    variant: "outline",
    icon: XCircle,
    color: "text-muted-foreground",
  },
  expired: {
    label: "Expired",
    variant: "destructive",
    icon: AlertTriangle,
    color: "text-red-400",
  },
};

export default function ReservationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: reservation, isLoading, isError } = useReservation(id);
  const confirmMutation = useConfirmReservation(id);
  const releaseMutation = useReleaseReservation(id);

  if (isLoading) {
    return (
      <div className="max-w-xl mx-auto space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full rounded-2xl" />
        <Skeleton className="h-32 w-full rounded-2xl" />
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-12 rounded-xl" />
          <Skeleton className="h-12 rounded-xl" />
        </div>
      </div>
    );
  }

  if (isError || !reservation) {
    return (
      <div className="max-w-xl mx-auto">
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/10 border border-red-500/20">
            <XCircle className="h-8 w-8 text-red-400" />
          </div>
          <div className="text-center">
            <p className="font-semibold text-red-400">Reservation not found</p>
            <p className="text-sm text-muted-foreground mt-1">
              The reservation ID <code className="font-mono text-xs">{id}</code>{" "}
              does not exist.
            </p>
          </div>
          <Link href="/">
            <Button variant="outline" className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              Back to Products
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const statusConfig = STATUS_CONFIG[reservation.status];
  const StatusIcon = statusConfig.icon;
  const isPending = reservation.status === "pending";
  const isTerminal = ["confirmed", "released", "expired"].includes(reservation.status);

  return (
    <div className="max-w-xl mx-auto space-y-6">
      {/* Back link */}
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Products
      </Link>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Reservation Checkout</h1>
          <p className="text-xs text-muted-foreground font-mono mt-1">
            #{reservation.id}
          </p>
        </div>
        <Badge
          variant={statusConfig.variant}
          className={cn("gap-1.5", statusConfig.color)}
        >
          <StatusIcon className="h-3.5 w-3.5" />
          {statusConfig.label}
        </Badge>
      </div>

      {/* Countdown Timer (only for pending reservations) */}
      {isPending && (
        <CountdownTimer expiresAt={reservation.expiresAt} />
      )}

      {/* Terminal state banner */}
      {isTerminal && (
        <div className={cn(
          "flex items-center gap-3 p-4 rounded-xl border",
          reservation.status === "confirmed"
            ? "bg-emerald-500/10 border-emerald-500/20"
            : reservation.status === "expired"
            ? "bg-red-500/10 border-red-500/20"
            : "bg-muted/50 border-border"
        )}>
          <StatusIcon className={cn("h-5 w-5 flex-shrink-0", statusConfig.color)} />
          <div>
            <p className={cn("font-semibold text-sm", statusConfig.color)}>
              {reservation.status === "confirmed" && "Purchase Confirmed!"}
              {reservation.status === "released" && "Reservation Cancelled"}
              {reservation.status === "expired" && "Reservation Expired"}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {reservation.status === "confirmed" &&
                "Your order has been placed and stock permanently deducted."}
              {reservation.status === "released" &&
                "Stock has been released back to inventory."}
              {reservation.status === "expired" &&
                "Your hold expired before payment was completed."}
            </p>
          </div>
        </div>
      )}

      {/* Reservation Details Card */}
      <Card className="border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-violet-400" />
            Order Details
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Product info */}
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-500/10 border border-violet-500/20 flex-shrink-0">
              <Package className="h-5 w-5 text-violet-400" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold">{reservation.product.name}</p>
              {reservation.product.sku && (
                <p className="text-xs text-muted-foreground font-mono">
                  SKU: {reservation.product.sku}
                </p>
              )}
              {reservation.product.description && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  {reservation.product.description}
                </p>
              )}
            </div>
          </div>

          <Separator />

          {/* Warehouse */}
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            <div>
              <p className="text-sm font-medium">{reservation.warehouse.name}</p>
              <p className="text-xs text-muted-foreground">{reservation.warehouse.location}</p>
            </div>
          </div>

          <Separator />

          {/* Summary grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-muted/50 p-3">
              <p className="text-xs text-muted-foreground">Quantity</p>
              <p className="font-bold text-xl mt-1">
                {reservation.quantity}
                <span className="text-sm text-muted-foreground font-normal ml-1">
                  unit{reservation.quantity !== 1 ? "s" : ""}
                </span>
              </p>
            </div>
            <div className="rounded-lg bg-muted/50 p-3">
              <p className="text-xs text-muted-foreground">Expires</p>
              <p className="font-medium text-sm mt-1">
                {new Date(reservation.expiresAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
              <p className="text-xs text-muted-foreground">
                {new Date(reservation.expiresAt).toLocaleDateString()}
              </p>
            </div>
          </div>

          {/* Metadata */}
          <div className="text-xs text-muted-foreground font-mono border-t border-border/50 pt-3 space-y-1">
            <div className="flex justify-between">
              <span>Created</span>
              <span>{new Date(reservation.createdAt).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>Status</span>
              <span className={statusConfig.color}>{reservation.status}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      {isPending && (
        <div className="flex gap-3">
          {/* Cancel button */}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                className="flex-1 gap-2 border-red-500/30 text-red-400 hover:bg-red-500/10 hover:border-red-500/50"
                disabled={releaseMutation.isPending || confirmMutation.isPending}
              >
                <XCircle className="h-4 w-4" />
                Cancel
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Cancel Reservation?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will release{" "}
                  <strong>{reservation.quantity} unit{reservation.quantity !== 1 ? "s" : ""}</strong>{" "}
                  of <strong>{reservation.product.name}</strong> back to
                  inventory. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep Reservation</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-red-600 hover:bg-red-700"
                  onClick={() => releaseMutation.mutate()}
                >
                  Yes, Cancel
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {/* Confirm / Pay button */}
          <Button
            className="flex-1 gap-2 bg-emerald-600 hover:bg-emerald-700"
            disabled={releaseMutation.isPending || confirmMutation.isPending}
            onClick={() => confirmMutation.mutate()}
          >
            {confirmMutation.isPending ? (
              <>
                <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Confirming...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Confirm Purchase
              </>
            )}
          </Button>
        </div>
      )}

      {/* Post-terminal actions */}
      {isTerminal && (
        <div className="flex gap-3">
          <Link href="/" className="flex-1">
            <Button variant="outline" className="w-full gap-2">
              <Boxes className="h-4 w-4" />
              Browse More Products
            </Button>
          </Link>
        </div>
      )}
    </div>
  );
}
