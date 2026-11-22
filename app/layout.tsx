import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lipenm SpA | Administración",
  description: "Administración financiera y operativa de Lipenm SpA",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
