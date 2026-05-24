import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ReactQueryProvider } from "@/components/providers/query-provider";
import { Toaster } from "@/components/ui/sonner";
import { Package2, Warehouse, LayoutDashboard } from "lucide-react";
import Link from "next/link";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "StockGuard — Inventory Reservation System",
  description:
    "Multi-warehouse inventory reservation system. Reserve stock safely during checkout to prevent overselling.",
  keywords: ["inventory", "reservation", "warehouse", "stock management"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen bg-background`}
      >
        <ReactQueryProvider>
          {/* Navigation */}
          <nav className="sticky top-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-xl">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex h-16 items-center justify-between">
                <Link href="/" className="flex items-center gap-2.5 group">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-600 shadow-lg shadow-violet-500/25">
                    <Package2 className="h-4 w-4 text-white" />
                  </div>
                  <span className="font-bold text-lg tracking-tight">
                    Stock<span className="text-violet-400">Guard</span>
                  </span>
                </Link>

                <div className="flex items-center gap-1">
                  <Link
                    href="/"
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    <span className="hidden sm:inline">Products</span>
                  </Link>
                  <Link
                    href="/warehouses"
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
                  >
                    <Warehouse className="h-4 w-4" />
                    <span className="hidden sm:inline">Warehouses</span>
                  </Link>
                </div>
              </div>
            </div>
          </nav>

          {/* Main content */}
          <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            {children}
          </main>

          {/* Toast notifications */}
          <Toaster
            position="top-right"
            richColors
            expand={false}
            closeButton
          />
        </ReactQueryProvider>
      </body>
    </html>
  );
}
