/**
 * Database Seed Script
 *
 * Populates the database with realistic sample data for development and demo.
 *
 * Run with: npm run db:seed
 */

import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import "dotenv/config";

// Use DIRECT_URL for seed — avoids pgbouncer limitations during bulk operations
const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL!;
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });


async function main() {
  console.log("🌱 Starting database seed...");

  // ─── Clean existing data ──────────────────────────────────────────────────
  await prisma.idempotencyRecord.deleteMany();
  await prisma.reservation.deleteMany();
  await prisma.inventory.deleteMany();
  await prisma.product.deleteMany();
  await prisma.warehouse.deleteMany();

  // ─── Create Warehouses ────────────────────────────────────────────────────
  const warehouses = await prisma.warehouse.createManyAndReturn({
    data: [
      { name: "Mumbai Central Hub", location: "Mumbai, Maharashtra, India" },
      { name: "Delhi Fulfillment Center", location: "New Delhi, Delhi, India" },
      { name: "Bengaluru Tech Park", location: "Bengaluru, Karnataka, India" },
    ],
  });

  console.log(`✅ Created ${warehouses.length} warehouses`);

  const [mumbai, delhi, bengaluru] = warehouses;

  // ─── Create Products ───────────────────────────────────────────────────────
  const products = await prisma.product.createManyAndReturn({
    data: [
      {
        name: "Wireless Noise-Cancelling Headphones",
        description: "Premium over-ear headphones with 40-hour battery life and active noise cancellation.",
        sku: "AUDIO-WNC-001",
      },
      {
        name: "Mechanical Gaming Keyboard",
        description: "RGB backlit mechanical keyboard with Cherry MX Blue switches.",
        sku: "PERIPHS-KB-002",
      },
      {
        name: "4K Ultra HD Monitor 27\"",
        description: "Professional-grade IPS panel with 144Hz refresh rate and G-Sync support.",
        sku: "DISPLAY-4K-003",
      },
      {
        name: "Ergonomic Office Chair",
        description: "Lumbar support mesh chair with adjustable armrests and 5-year warranty.",
        sku: "FURN-CHAIR-004",
      },
      {
        name: "USB-C Hub 10-Port",
        description: "Thunderbolt 4 compatible hub with HDMI, SD card, and 100W PD charging.",
        sku: "CONNECT-HUB-005",
      },
      {
        name: "Standing Desk Converter",
        description: "Height-adjustable desk converter, supports monitors up to 34 inches.",
        sku: "FURN-DESK-006",
      },
      {
        name: "Webcam 4K AutoFocus",
        description: "AI-powered framing, low-light correction, and built-in ring light.",
        sku: "CAMERA-WC-007",
      },
      {
        name: "Portable SSD 2TB",
        description: "NVMe-based external SSD with 2000MB/s read speed in ruggedized casing.",
        sku: "STORAGE-SSD-008",
      },
    ],
  });

  console.log(`✅ Created ${products.length} products`);

  // ─── Create Inventory ─────────────────────────────────────────────────────
  // Intentionally create some scarcity for demo purposes
  const inventoryData = [
    // Headphones — plentiful in Mumbai, low in Delhi, none in Bengaluru
    { productId: products[0].id, warehouseId: mumbai.id, totalUnits: 50, reservedUnits: 5 },
    { productId: products[0].id, warehouseId: delhi.id, totalUnits: 8, reservedUnits: 6 },
    { productId: products[0].id, warehouseId: bengaluru.id, totalUnits: 3, reservedUnits: 3 },

    // Keyboard — good stock everywhere
    { productId: products[1].id, warehouseId: mumbai.id, totalUnits: 30, reservedUnits: 2 },
    { productId: products[1].id, warehouseId: delhi.id, totalUnits: 25, reservedUnits: 3 },
    { productId: products[1].id, warehouseId: bengaluru.id, totalUnits: 20, reservedUnits: 1 },

    // Monitor — scarce, good for concurrency demos!
    { productId: products[2].id, warehouseId: mumbai.id, totalUnits: 5, reservedUnits: 3 },
    { productId: products[2].id, warehouseId: delhi.id, totalUnits: 3, reservedUnits: 2 },
    { productId: products[2].id, warehouseId: bengaluru.id, totalUnits: 2, reservedUnits: 1 },

    // Chair — heavy item, limited to Mumbai and Delhi
    { productId: products[3].id, warehouseId: mumbai.id, totalUnits: 15, reservedUnits: 0 },
    { productId: products[3].id, warehouseId: delhi.id, totalUnits: 10, reservedUnits: 2 },

    // USB Hub — good stock
    { productId: products[4].id, warehouseId: mumbai.id, totalUnits: 100, reservedUnits: 10 },
    { productId: products[4].id, warehouseId: delhi.id, totalUnits: 80, reservedUnits: 5 },
    { productId: products[4].id, warehouseId: bengaluru.id, totalUnits: 60, reservedUnits: 3 },

    // Standing Desk — bulk item, Mumbai only
    { productId: products[5].id, warehouseId: mumbai.id, totalUnits: 8, reservedUnits: 1 },

    // Webcam — decent stock
    { productId: products[6].id, warehouseId: mumbai.id, totalUnits: 40, reservedUnits: 4 },
    { productId: products[6].id, warehouseId: delhi.id, totalUnits: 35, reservedUnits: 2 },
    { productId: products[6].id, warehouseId: bengaluru.id, totalUnits: 25, reservedUnits: 3 },

    // SSD — 1 unit left in Bengaluru for concurrency demo
    { productId: products[7].id, warehouseId: mumbai.id, totalUnits: 20, reservedUnits: 2 },
    { productId: products[7].id, warehouseId: delhi.id, totalUnits: 15, reservedUnits: 1 },
    { productId: products[7].id, warehouseId: bengaluru.id, totalUnits: 1, reservedUnits: 0 },
  ];

  await prisma.inventory.createMany({ data: inventoryData });
  console.log(`✅ Created ${inventoryData.length} inventory records`);

  // ─── Summary ───────────────────────────────────────────────────────────────
  console.log("\n📊 Seed Summary:");
  console.log(`   Warehouses: ${warehouses.length}`);
  console.log(`   Products:   ${products.length}`);
  console.log(`   Inventory:  ${inventoryData.length} records`);
  console.log(
    "\n💡 Tip: The Portable SSD 2TB in Bengaluru has only 1 unit — great for testing concurrency!"
  );
  console.log("\n🚀 Database seeded successfully!\n");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
