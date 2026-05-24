"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateReservation } from "@/hooks/use-reservations";
import type { ProductWithInventory, InventoryWithWarehouse } from "@/lib/validations";
import { Package, MapPin, AlertCircle, CheckCircle } from "lucide-react";

interface ReserveDialogProps {
  product: ProductWithInventory;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ReserveDialog({ product, open, onOpenChange }: ReserveDialogProps) {
  const router = useRouter();
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>("");
  const [quantity, setQuantity] = useState<number>(1);
  const createReservation = useCreateReservation();

  const availableInventory = product.inventory.filter(
    (inv) => inv.availableUnits > 0
  );

  const selectedInventory = product.inventory.find(
    (inv) => inv.warehouseId === selectedWarehouseId
  );

  const maxQuantity = selectedInventory?.availableUnits ?? 0;

  const handleReserve = async () => {
    if (!selectedWarehouseId) return;

    const result = await createReservation.mutateAsync({
      productId: product.id,
      warehouseId: selectedWarehouseId,
      quantity,
    });

    onOpenChange(false);
    router.push(`/reservations/${result.id}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5 text-violet-500" />
            Reserve Stock
          </DialogTitle>
          <DialogDescription>
            Reserve units of <strong>{product.name}</strong> for 10 minutes
            while you complete checkout.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Product info */}
          <Card className="bg-muted/30 border-dashed">
            <CardContent className="pt-4 pb-3">
              <p className="font-semibold text-sm">{product.name}</p>
              {product.sku && (
                <p className="text-xs text-muted-foreground">SKU: {product.sku}</p>
              )}
              {product.description && (
                <p className="text-xs text-muted-foreground mt-1">
                  {product.description}
                </p>
              )}
            </CardContent>
          </Card>

          {/* Warehouse selection */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Select Warehouse</label>
            {availableInventory.length === 0 ? (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                No stock available in any warehouse
              </div>
            ) : (
              <Select
                value={selectedWarehouseId}
                onValueChange={setSelectedWarehouseId}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Choose a warehouse..." />
                </SelectTrigger>
                <SelectContent>
                  {product.inventory.map((inv) => (
                    <SelectItem
                      key={inv.warehouseId}
                      value={inv.warehouseId}
                      disabled={inv.availableUnits === 0}
                    >
                      <div className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>{inv.warehouse.name}</span>
                        <span className="text-muted-foreground text-xs">
                          — {inv.warehouse.location}
                        </span>
                        <Badge
                          variant={inv.availableUnits > 5 ? "secondary" : inv.availableUnits > 0 ? "outline" : "destructive"}
                          className="ml-auto text-[10px]"
                        >
                          {inv.availableUnits} avail
                        </Badge>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Quantity selection */}
          {selectedWarehouseId && maxQuantity > 0 && (
            <div className="space-y-2">
              <label className="text-sm font-medium">
                Quantity{" "}
                <span className="text-muted-foreground font-normal">
                  (max {maxQuantity})
                </span>
              </label>
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  disabled={quantity <= 1}
                >
                  −
                </Button>
                <span className="w-12 text-center font-bold text-lg">
                  {quantity}
                </span>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setQuantity(Math.min(maxQuantity, quantity + 1))}
                  disabled={quantity >= maxQuantity}
                >
                  +
                </Button>
              </div>
            </div>
          )}

          {/* Stock warning */}
          {selectedInventory && selectedInventory.availableUnits <= 3 && selectedInventory.availableUnits > 0 && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 text-sm">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              Only {selectedInventory.availableUnits} unit{selectedInventory.availableUnits !== 1 ? "s" : ""} left — act fast!
            </div>
          )}

          {/* Confirm info */}
          {selectedWarehouseId && maxQuantity > 0 && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-violet-500/10 border border-violet-500/20 text-violet-300 text-sm">
              <CheckCircle className="h-4 w-4 flex-shrink-0" />
              Stock will be held for 10 minutes while you complete checkout
            </div>
          )}
        </div>

        <div className="flex gap-3 pt-2">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            className="flex-1 bg-violet-600 hover:bg-violet-700"
            disabled={
              !selectedWarehouseId ||
              maxQuantity === 0 ||
              createReservation.isPending
            }
            onClick={handleReserve}
          >
            {createReservation.isPending ? (
              <span className="flex items-center gap-2">
                <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Reserving...
              </span>
            ) : (
              `Reserve ${quantity} Unit${quantity !== 1 ? "s" : ""}`
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Inventory badge helper ───────────────────────────────────────────────────

export function StockBadge({ inventory }: { inventory: InventoryWithWarehouse[] }) {
  const totalAvailable = inventory.reduce(
    (sum, inv) => sum + inv.availableUnits,
    0
  );

  if (totalAvailable === 0) {
    return <Badge variant="destructive">Out of Stock</Badge>;
  }
  if (totalAvailable <= 5) {
    return (
      <Badge variant="outline" className="border-amber-500/50 text-amber-400">
        Low Stock — {totalAvailable} left
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="text-emerald-400 border-emerald-500/20">
      {totalAvailable} in Stock
    </Badge>
  );
}
