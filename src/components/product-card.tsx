"use client";

import { useState } from "react";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ReserveDialog, StockBadge } from "@/components/reserve-dialog";
import { Separator } from "@/components/ui/separator";
import type { ProductWithInventory } from "@/lib/validations";
import { Package, MapPin, ShoppingCart, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";

interface ProductCardProps {
  product: ProductWithInventory;
}

export function ProductCard({ product }: ProductCardProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [inventoryExpanded, setInventoryExpanded] = useState(false);

  const totalAvailable = product.inventory.reduce(
    (sum, inv) => sum + inv.availableUnits,
    0
  );
  const totalReserved = product.inventory.reduce(
    (sum, inv) => sum + inv.reservedUnits,
    0
  );
  const totalStock = product.inventory.reduce(
    (sum, inv) => sum + inv.totalUnits,
    0
  );
  const hasStock = totalAvailable > 0;

  return (
    <>
      <Card className={cn(
        "flex flex-col overflow-hidden border transition-all duration-200 hover:shadow-lg hover:shadow-violet-500/5 hover:border-violet-500/30 group",
        !hasStock && "opacity-60"
      )}>
        {/* Product image / icon area */}
        <div className="relative h-40 bg-gradient-to-br from-violet-500/10 via-purple-500/5 to-indigo-500/10 flex items-center justify-center border-b border-border/50">
          {product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.imageUrl}
              alt={product.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <Package className="h-16 w-16 text-violet-400/50 group-hover:text-violet-400/80 transition-colors" />
          )}
          <div className="absolute top-3 right-3">
            <StockBadge inventory={product.inventory} />
          </div>
          {product.sku && (
            <div className="absolute top-3 left-3">
              <Badge variant="outline" className="text-[10px] font-mono bg-background/80">
                {product.sku}
              </Badge>
            </div>
          )}
        </div>

        <CardHeader className="pb-2">
          <h3 className="font-semibold text-lg leading-tight">{product.name}</h3>
          {product.description && (
            <p className="text-sm text-muted-foreground line-clamp-2">
              {product.description}
            </p>
          )}
        </CardHeader>

        <CardContent className="flex-1 pb-2 space-y-3">
          {/* Stock summary */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-muted/50 p-2">
              <p className="text-xs text-muted-foreground">Total</p>
              <p className="font-bold text-sm">{totalStock}</p>
            </div>
            <div className="rounded-lg bg-amber-500/10 p-2">
              <p className="text-xs text-amber-400/70">Reserved</p>
              <p className="font-bold text-sm text-amber-400">{totalReserved}</p>
            </div>
            <div className={cn(
              "rounded-lg p-2",
              hasStock ? "bg-emerald-500/10" : "bg-red-500/10"
            )}>
              <p className={cn(
                "text-xs",
                hasStock ? "text-emerald-400/70" : "text-red-400/70"
              )}>Available</p>
              <p className={cn(
                "font-bold text-sm",
                hasStock ? "text-emerald-400" : "text-red-400"
              )}>
                {totalAvailable}
              </p>
            </div>
          </div>

          {/* Warehouse breakdown toggle */}
          {product.inventory.length > 0 && (
            <div>
              <button
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors w-full"
                onClick={() => setInventoryExpanded(!inventoryExpanded)}
              >
                <MapPin className="h-3 w-3" />
                {product.inventory.length} warehouse{product.inventory.length !== 1 ? "s" : ""}
                {inventoryExpanded ? (
                  <ChevronUp className="h-3 w-3 ml-auto" />
                ) : (
                  <ChevronDown className="h-3 w-3 ml-auto" />
                )}
              </button>

              {inventoryExpanded && (
                <div className="mt-2 space-y-1.5 border border-border/50 rounded-lg p-2 bg-muted/20">
                  {product.inventory.map((inv) => (
                    <div key={inv.id} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <MapPin className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                        <span className="truncate font-medium">{inv.warehouse.name}</span>
                        <span className="text-muted-foreground truncate hidden sm:block">
                          {inv.warehouse.location}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                        <span className="text-amber-400 tabular-nums">{inv.reservedUnits}⏳</span>
                        <span className={cn(
                          "font-bold tabular-nums",
                          inv.availableUnits > 0 ? "text-emerald-400" : "text-red-400"
                        )}>
                          {inv.availableUnits} avail
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </CardContent>

        <Separator />

        <CardFooter className="pt-3">
          <Button
            className="w-full bg-violet-600 hover:bg-violet-700 gap-2"
            disabled={!hasStock}
            onClick={() => setDialogOpen(true)}
          >
            <ShoppingCart className="h-4 w-4" />
            {hasStock ? "Reserve Stock" : "Out of Stock"}
          </Button>
        </CardFooter>
      </Card>

      <ReserveDialog
        product={product}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
      />
    </>
  );
}
