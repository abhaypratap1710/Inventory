import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { handleApiError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const products = await prisma.product.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        inventory: {
          include: {
            warehouse: {
              select: { id: true, name: true, location: true },
            },
          },
          orderBy: { warehouse: { name: "asc" } },
        },
      },
    });

    const data = products.map((product) => ({
      id: product.id,
      name: product.name,
      description: product.description,
      sku: product.sku,
      imageUrl: product.imageUrl,
      createdAt: product.createdAt.toISOString(),
      inventory: product.inventory.map((inv) => ({
        id: inv.id,
        warehouseId: inv.warehouseId,
        totalUnits: inv.totalUnits,
        reservedUnits: inv.reservedUnits,
        availableUnits: Math.max(0, inv.totalUnits - inv.reservedUnits),
        warehouse: inv.warehouse,
      })),
    }));

    return NextResponse.json({ data });
  } catch (error) {
    return handleApiError(error);
  }
}
