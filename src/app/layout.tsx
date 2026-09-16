import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "NLAMS — National Land Acquisition & Management System",
  description:
    "A centralized, GIS-enabled workflow platform with Agentic AI Document Intelligence for transparent land-acquisition operations.",
  keywords: [
    "land acquisition",
    "GIS",
    "AI document intelligence",
    "Smart India Hackathon",
    "SIH26016",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} antialiased`}
    >
      <body className="min-h-screen bg-[#052424] text-white font-[family-name:var(--font-primary)]">
        {children}
      </body>
    </html>
  );
}
