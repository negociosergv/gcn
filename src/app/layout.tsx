import type { Metadata } from "next";
import "./v7.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dashboard Directivo · GCN",
  description: "Tablero ejecutivo de Gerencia de Global CEO Net. Corte comercial y de pauta para Lima y Arequipa.",
  icons: { icon: "/favicon.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-PE" data-theme="dark">
      <body>{children}</body>
    </html>
  );
}
