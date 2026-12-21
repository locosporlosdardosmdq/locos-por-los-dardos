import type { Metadata } from 'next';

const DEFAULT_PRODUCTION_URL = 'https://locosporlosdardos.com.ar';

export function getSiteUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (
    envUrl &&
    /^https?:\/\//i.test(envUrl) &&
    !envUrl.includes('localhost') &&
    !envUrl.includes('127.0.0.1') &&
    !envUrl.includes('tu-proyecto.vercel.app') &&
    !envUrl.includes('tu-dominio.vercel.app')
  ) {
    return envUrl.replace(/\/+$/, '');
  }

  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd && !vercelProd.includes('localhost')) {
    const withProtocol = /^https?:\/\//i.test(vercelProd)
      ? vercelProd
      : `https://${vercelProd}`;
    return withProtocol.replace(/\/+$/, '');
  }

  return DEFAULT_PRODUCTION_URL;
}

export const SITE_URL = getSiteUrl();
export const SITE_NAME = 'Locos por los Dardos';
export const DEFAULT_OG_IMAGE = '/images/darderos.jpeg';

export interface RouteMetadataOptions {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  noIndex?: boolean;
  ogType?: 'website' | 'profile' | 'article';
}

export function buildRouteMetadata({
  title,
  description,
  path,
  keywords,
  noIndex = false,
  ogType = 'website',
}: RouteMetadataOptions): Metadata {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const canonicalUrl = normalizedPath === '/' ? SITE_URL : `${SITE_URL}${normalizedPath}`;

  return {
    title,
    description,
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: ogType,
      locale: 'es_AR',
      alternateLocale: ['es_ES', 'es_MX', 'es_CO', 'es_CL', 'es_UY'],
      url: canonicalUrl,
      siteName: SITE_NAME,
      title,
      description,
      images: [
        {
          url: DEFAULT_OG_IMAGE,
          width: 1600,
          height: 720,
          alt: `${SITE_NAME} — Anotador de Dardos 501 y Cricket + Gestor de Torneos Gratis`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
    robots: noIndex
      ? {
          index: false,
          follow: false,
          nocache: true,
        }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            'max-image-preview': 'large',
            'max-snippet': -1,
            'max-video-preview': -1,
          },
        },
  };
}

export function getPlatformJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        '@id': `${SITE_URL}/#software`,
        name: 'Locos por los Dardos — Anotador Online 501/Cricket y Gestor de Torneos',
        alternateName: ['Locos por los Dardos', 'Darderos MDQ Scorer & Tournaments'],
        url: SITE_URL,
        applicationCategory: 'SportsApplication',
        applicationSubCategory: 'Darts Scorer & Tournament Bracket Manager',
        operatingSystem: 'Web, Android, iOS, Windows, macOS',
        inLanguage: ['es', 'en', 'pt-BR'],
        isAccessibleForFree: true,
        offers: [
          {
            '@type': 'Offer',
            name: 'Torneos Presenciales de Club (Dianas QR / TV 32") y Marcador Local + Prueba 14 Días',
            price: '0',
            priceCurrency: 'USD',
            availability: 'https://schema.org/InStock',
          },
          {
            '@type': 'Offer',
            name: 'Licencia Oficial — Promo Bienvenida Primeros 2 Meses (50% OFF)',
            price: '2.50',
            priceCurrency: 'USD',
            availability: 'https://schema.org/InStock',
          },
          {
            '@type': 'Offer',
            name: 'Licencia Mensual Oficial (Perfil Cloud, Entrenamiento Diario, Bot 10 Niveles y Salas 1v1 Webcam)',
            price: '5.00',
            priceCurrency: 'USD',
            availability: 'https://schema.org/InStock',
          },
        ],
        description:
          'Plataforma web y PWA multilingüe (ES/EN/PT-BR) para jugar a los dardos online con cámara en vivo (501 Double Out, 301 y Cricket), gestionar torneos y ligas con zonas, llaves estilo N01 y dianas QR de club libres, pantalla TV 32 pulgadas, entrenamiento diario con Bot Adaptativo de 10 niveles, ranking AVG e insignias.',
        featureList: [
          'Anotador de dardos táctil gratuito para X01 (501, 301, Double Out, Single Out) y Cricket estándar',
          'Salas online 1v1 con videollamada WebRTC P2P, cámara de celular por código QR y soporte de cámaras USB de aros Autodarts',
          'Planilla de tiro a 2 columnas con conteo exacto de dardos (3, 6, 9...), registro de dardos al cierre (1, 2 o 3) y locutor de voz',
          'Gestor gratuito de torneos y ligas de dardos: fase de grupos (Round Robin), eliminación simple, doble eliminación con Gran Final Reset y modalidad parejas',
          'Vista de llaves para TV de 32 pulgadas en clubes, Modo Espectador con cámara en vivo sin login y Modo Mesa de Control delegada por enlace',
          'Directorio internacional de jugadores con cartas coleccionables, recorte IA de foto en navegador y estadísticas aisladas por ámbito competitivo',
        ],
        screenshot: `${SITE_URL}${DEFAULT_OG_IMAGE}`,
        author: {
          '@id': `${SITE_URL}/#organization`,
        },
        publisher: {
          '@id': `${SITE_URL}/#organization`,
        },
      },
      {
        '@type': 'SportsOrganization',
        '@id': `${SITE_URL}/#organization`,
        name: 'Locos por los Dardos & Darderos Mar del Plata',
        url: SITE_URL,
        sport: 'Darts',
        logo: `${SITE_URL}/logos/logo-mdq.png`,
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Mar del Plata',
          addressRegion: 'Buenos Aires',
          addressCountry: 'AR',
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: SITE_URL,
        name: SITE_NAME,
        inLanguage: 'es',
        publisher: {
          '@id': `${SITE_URL}/#organization`,
        },
      },
    ],
  };
}
