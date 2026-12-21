
import type { Metadata } from "next";

import {
  Inter,
  Manrope,
} from "next/font/google";

import "./utilisateurs.css";
import "./globals.css";
import "./admin.css";
import "./prestataires.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
});

export const metadata: Metadata = {
  title: "Administration | DAYKARA",
  description:
    "Espace d’administration de la plateforme DAYKARA.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body
        className={`${inter.variable} ${manrope.variable}`}
      >
        {children}
      </body>
    </html>
  );
}
