import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handleApiError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const warehouses = await prisma.warehouse.findMany({
      orderBy: { name: "asc" },
      include: {
        inventory: {
          include: {
            product: {
              select: { id: true, name: true, sku: true },
            },
          },
        },
      },
    });

    const data = warehouses.map((wh) => ({
      id: wh.id,
      name: wh.name,
      location: wh.location,
      createdAt: wh.createdAt.toISOString(),
      totalProducts: wh.inventory.length,
      inventory: wh.inventory.map((inv) => ({
        productId: inv.productId,
        productName: inv.product.name,
        productSku: inv.product.sku,
        totalUnits: inv.totalUnits,
        reservedUnits: inv.reservedUnits,
        availableUnits: Math.max(0, inv.totalUnits - inv.reservedUnits),
      })),
    }));

    return NextResponse.json({ data });
  } catch (error) {
    return handleApiError(error);
  }
}
