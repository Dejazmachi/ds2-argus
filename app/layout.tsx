import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { product } from "@/lib/config";

export const metadata: Metadata = {
  title: product.name,
  description: product.tagline,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <header className="border-b border-border">
          <nav className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
            <Link href="/" className="font-semibold">
              {product.name}
            </Link>
            <span className="text-sm text-muted-foreground">
              Reads DS2 pilot data through the Connector
            </span>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
