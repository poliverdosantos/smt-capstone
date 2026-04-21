import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SMT Capstone — Sistema de Monitoreo de Tráfico',
  description: 'Dashboard de monitoreo de tráfico vehicular en tiempo real para Bolivia',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
