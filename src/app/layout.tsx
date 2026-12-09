import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "ECCOLA STUDIO", template: "%s · ECCOLA STUDIO" },
  description: "Plataforma de gestión creativa, contenido y aprobaciones de ECCOLA.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#152C44" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300..600&family=Inter+Tight:wght@400;500;600&display=swap" rel="stylesheet" />
      </head>
      <body>
        {children}
        <Toaster position="bottom-right" toastOptions={{ style: { background: "#152C44", color: "#FAF5EF", border: "none", fontFamily: "var(--font-sans)" } }} />
      </body>
    </html>
  );
}
