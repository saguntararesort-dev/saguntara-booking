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
    <html lang="en">
      <body className="min-h-screen bg-stone-50 text-stone-900 antialiased">
        {children}
      </body>
    </html>
  );
}
