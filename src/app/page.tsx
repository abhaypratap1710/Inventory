"use client";

import { useProducts } from "@/hooks/use-reservations";
import { ProductCard } from "@/components/product-card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, Package, RefreshCw, Boxes } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function ProductsPage() {
  const { data: products, isLoading, isError, refetch, isFetching } = useProducts();

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Boxes className="h-6 w-6 text-violet-400" />
            <h1 className="text-3xl font-bold tracking-tight">Products</h1>
          </div>
          <p className="text-muted-foreground">
            Reserve inventory across multiple warehouses. Stock is held for{" "}
            <span className="text-violet-400 font-medium">10 minutes</span>{" "}
            while you complete checkout.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-shrink-0">
          {products && (
            <Badge variant="outline" className="text-xs">
              {products.length} product{products.length !== 1 ? "s" : ""}
            </Badge>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="gap-2"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        </div>
      </div>

      {/* Live indicator */}
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
        </span>
        Live stock updates every 15 seconds
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <Skeleton className="h-40 w-full rounded-xl" />
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-10 w-full rounded-lg" />
            </div>
          ))}
        </div>
      )}

      {/* Error state */}
      {isError && (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/10 border border-red-500/20">
            <AlertCircle className="h-8 w-8 text-red-400" />
          </div>
          <div className="text-center">
            <p className="font-semibold text-red-400">Failed to load products</p>
            <p className="text-sm text-muted-foreground mt-1">
              Check your database connection and try again.
            </p>
          </div>
          <Button variant="outline" onClick={() => refetch()}>
            Try Again
          </Button>
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !isError && products?.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted border border-border">
            <Package className="h-8 w-8 text-muted-foreground" />
          </div>
          <div className="text-center">
            <p className="font-semibold">No products found</p>
            <p className="text-sm text-muted-foreground mt-1">
              Run the seed script to populate the database with sample data.
            </p>
          </div>
          <code className="text-xs bg-muted px-3 py-2 rounded-lg font-mono text-violet-400">
            npm run db:seed
          </code>
        </div>
      )}

      {/* Product grid */}
      {!isLoading && products && products.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
