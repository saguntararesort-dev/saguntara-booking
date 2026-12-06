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
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(localStorage.getItem("saguntara-theme")==="dark"){document.documentElement.classList.add("dark");}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen bg-[#FAFAF9] font-body text-[#1C1917] antialiased transition-colors dark:bg-[#0C0A09] dark:text-[#F5F5F4]">
        {children}
      </body>
    </html>
  );
}
