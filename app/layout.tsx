import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lipem SpA | Administración",
  description: "Administración financiera y operativa de Lipem SpA",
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
