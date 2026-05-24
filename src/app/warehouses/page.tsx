"use client";

import { useWarehouses } from "@/hooks/use-reservations";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, MapPin, Warehouse, Package } from "lucide-react";
import { cn } from "@/lib/utils";

interface WarehouseInventoryItem {
  productId: string;
  productName: string;
  productSku: string | null;
  totalUnits: number;
  reservedUnits: number;
  availableUnits: number;
}

interface WarehouseData {
  id: string;
  name: string;
  location: string;
  createdAt: string;
  totalProducts: number;
  inventory: WarehouseInventoryItem[];
}

export default function WarehousesPage() {
  const { data: warehouses, isLoading, isError } = useWarehouses();

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Warehouse className="h-6 w-6 text-violet-400" />
          <h1 className="text-3xl font-bold tracking-tight">Warehouses</h1>
        </div>
        <p className="text-muted-foreground">
          Real-time inventory levels across all fulfillment centers.
        </p>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="space-y-6">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-64 w-full rounded-2xl" />
          ))}
        </div>
      )}

      {/* Error */}
      {isError && (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/10 border border-red-500/20">
            <AlertCircle className="h-8 w-8 text-red-400" />
          </div>
          <p className="font-semibold text-red-400">Failed to load warehouses</p>
        </div>
      )}

      {/* Warehouse cards */}
      {!isLoading && warehouses && (
        <div className="space-y-6">
          {warehouses.map((warehouse: WarehouseData) => {
            const totalStock = warehouse.inventory.reduce(
              (sum: number, inv: WarehouseInventoryItem) => sum + inv.totalUnits,
              0
            );
            const totalReserved = warehouse.inventory.reduce(
              (sum: number, inv: WarehouseInventoryItem) => sum + inv.reservedUnits,
              0
            );
            const totalAvailable = warehouse.inventory.reduce(
              (sum: number, inv: WarehouseInventoryItem) => sum + inv.availableUnits,
              0
            );
            const utilizationPct =
              totalStock > 0
                ? Math.round((totalReserved / totalStock) * 100)
                : 0;

            return (
              <Card key={warehouse.id} className="border-border/60 overflow-hidden">
                <CardHeader className="bg-gradient-to-r from-violet-500/5 to-transparent border-b border-border/50">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <CardTitle className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-500/10 border border-violet-500/20">
                        <Warehouse className="h-4.5 w-4.5 text-violet-400" />
                      </div>
                      <div>
                        <p className="text-lg">{warehouse.name}</p>
                        <p className="flex items-center gap-1 text-xs font-normal text-muted-foreground mt-0.5">
                          <MapPin className="h-3 w-3" />
                          {warehouse.location}
                        </p>
                      </div>
                    </CardTitle>

                    {/* Summary badges */}
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline" className="gap-1.5 text-xs">
                        <Package className="h-3 w-3" />
                        {warehouse.totalProducts} SKU{warehouse.totalProducts !== 1 ? "s" : ""}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={cn(
                          "gap-1.5 text-xs",
                          totalAvailable === 0
                            ? "text-red-400 border-red-500/30"
                            : "text-emerald-400 border-emerald-500/30"
                        )}
                      >
                        {totalAvailable} available
                      </Badge>
                      {totalReserved > 0 && (
                        <Badge
                          variant="outline"
                          className="gap-1.5 text-xs text-amber-400 border-amber-500/30"
                        >
                          {totalReserved} reserved
                        </Badge>
                      )}
                    </div>
                  </div>

                  {/* Utilization bar */}
                  <div className="mt-3">
                    <div className="flex justify-between text-xs text-muted-foreground mb-1">
                      <span>Reservation pressure</span>
                      <span>{utilizationPct}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          utilizationPct > 80
                            ? "bg-red-500"
                            : utilizationPct > 50
                            ? "bg-amber-500"
                            : "bg-emerald-500"
                        )}
                        style={{ width: `${utilizationPct}%` }}
                      />
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="p-0">
                  {warehouse.inventory.length === 0 ? (
                    <div className="flex items-center justify-center py-8 text-sm text-muted-foreground gap-2">
                      <Package className="h-4 w-4" />
                      No inventory tracked at this warehouse
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent border-border/50">
                          <TableHead>Product</TableHead>
                          <TableHead className="text-center">Total</TableHead>
                          <TableHead className="text-center">Reserved</TableHead>
                          <TableHead className="text-center">Available</TableHead>
                          <TableHead className="text-center">Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {warehouse.inventory.map((inv: WarehouseInventoryItem) => (
                          <TableRow
                            key={inv.productId}
                            className="border-border/30"
                          >
                            <TableCell>
                              <div>
                                <p className="font-medium text-sm">
                                  {inv.productName}
                                </p>
                                {inv.productSku && (
                                  <p className="text-xs text-muted-foreground font-mono">
                                    {inv.productSku}
                                  </p>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-center tabular-nums">
                              {inv.totalUnits}
                            </TableCell>
                            <TableCell className="text-center">
                              <span
                                className={cn(
                                  "tabular-nums",
                                  inv.reservedUnits > 0
                                    ? "text-amber-400 font-medium"
                                    : "text-muted-foreground"
                                )}
                              >
                                {inv.reservedUnits}
                              </span>
                            </TableCell>
                            <TableCell className="text-center">
                              <span
                                className={cn(
                                  "tabular-nums font-bold",
                                  inv.availableUnits > 5
                                    ? "text-emerald-400"
                                    : inv.availableUnits > 0
                                    ? "text-amber-400"
                                    : "text-red-400"
                                )}
                              >
                                {inv.availableUnits}
                              </span>
                            </TableCell>
                            <TableCell className="text-center">
                              {inv.availableUnits === 0 ? (
                                <Badge variant="destructive" className="text-[10px]">
                                  Out of Stock
                                </Badge>
                              ) : inv.availableUnits <= 3 ? (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] text-amber-400 border-amber-500/30"
                                >
                                  Low Stock
                                </Badge>
                              ) : (
                                <Badge
                                  variant="secondary"
                                  className="text-[10px] text-emerald-400"
                                >
                                  In Stock
                                </Badge>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
