import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Saguntara Homestay — Coastal Konkan Stay & Malvani Dining",
  description:
    "Book AC and Non-AC homestay rooms with authentic Malvani home-cooked meals.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-stone-50 text-stone-900 antialiased transition-colors dark:bg-stone-950 dark:text-stone-100">
        {children}
      </body>
    </html>
  );
}
