import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from './providers';
import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  SITE_URL,
  getPlatformJsonLd,
} from '@/lib/site-config';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  category: 'sports',
  title: {
    default:
      'Anotador de Dardos Online Gratis 501 y Cricket + Torneos en Vivo | Locos por los Dardos',
    template: '%s | Locos por los Dardos',
  },
  description:
    'Plataforma gratuita de dardos en español: anotador táctil 501 Double Out y Cricket con cámara en vivo (webcam o celular por QR), gestor gratis de torneos y ligas con llaves estilo N01, ranking AVG y fichas de jugadores.',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/logos/logo-mdq-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/logos/logo-mdq.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: '/logos/logo-mdq-192.png',
  },
  keywords: [
    'anotador de dardos online gratis',
    'marcador de dardos 501 gratis',
    'anotador cricket dardos',
    'jugar dardos online con webcam',
    'gestor de torneos de dardos gratis',
    'armar torneo de dardos',
    'llaves de torneos de dardos en vivo',
    'dardos 501 doble out',
    'ranking de dardos',
    'dardos argentina',
    'darderos mar del plata',
  ],
  authors: [{ name: 'Locos por los Dardos & Darderos MDQ', url: SITE_URL }],
  creator: 'Locos por los Dardos',
  publisher: 'Locos por los Dardos & Darderos MDQ',
  alternates: {
    canonical: SITE_URL,
  },
  openGraph: {
    type: 'website',
    locale: 'es_AR',
    alternateLocale: ['es_ES', 'es_MX', 'es_CO', 'es_CL', 'es_UY'],
    url: SITE_URL,
    siteName: SITE_NAME,
    title:
      'Anotador de Dardos Online Gratis 501 y Cricket + Gestor de Torneos en Vivo',
    description:
      'Anotador gratuito 501 y Cricket con webcam o cámara móvil por QR, torneos y ligas con zonas y llaves en tiempo real, pantalla TV 32" y estadísticas AVG auditadas.',
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1600,
        height: 720,
        alt: 'Locos por los Dardos — Anotador 501 y Cricket Online + Torneos en Vivo',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title:
      'Anotador de Dardos Online Gratis 501 y Cricket + Gestor de Torneos',
    description:
      'Juega dardos 501 y Cricket online con cámara verificada y organiza torneos y ligas gratis en español.',
    images: [DEFAULT_OG_IMAGE],
  },
};

export const viewport: Viewport = {
  themeColor: '#07090e',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = getPlatformJsonLd();

  return (
    <html lang="es" className="dark">
      <head>
        <link rel="apple-touch-icon" href="/logos/logo-mdq-192.png" />
        <link
          rel="alternate"
          type="text/plain"
          href="/llms.txt"
          title="Locos por los Dardos — Ficha Técnica para Asistentes IA"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="min-h-screen bg-board-dark text-white flex flex-col antialiased selection:bg-board-green selection:text-board-charcoal">
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
