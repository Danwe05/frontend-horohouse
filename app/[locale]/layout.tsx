import type { Metadata } from "next";
import localFont from "next/font/local";
import "../globals.css";
import { AuthProvider } from '@/contexts/AuthContext';
import { ChatProviderWrapper } from '@/contexts/ChatProviderWrapper';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ConfirmHost } from '@/components/feedback/confirm';
import { NavProgress } from '@/components/feedback/NavProgress';
import { Toasts } from '@/components/feedback/Toasts';
import ConditionalNavbar from "@/components/ConditionalNavbar";
import { SpeedInsights } from '@vercel/speed-insights/next';
import { Analytics } from "@vercel/analytics/next";
import ConditionalFooter from "@/components/ConditionalFooter";

// Plus Jakarta Sans, the app's font: one 27 KB file with every weight, served from this site
// (no download from Google at build time)
const jakarta = localFont({
  src: "../fonts/PlusJakartaSans-latin-var.woff2",
  variable: "--font-jakarta",
  weight: "200 800",
  display: "swap",
});

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://www.horohouse.com";

// What search engines and shared links show for a page that says nothing of its own
const HOME: Record<'en' | 'fr', { title: string; description: string }> = {
  en: {
    title: "HoroHouse — Homes, stays and hotels in Cameroon",
    description: "Homes to rent, short stays, hotels, event halls and student rooms in Yaoundé, Douala and across Cameroon. Pay with MTN MoMo, Orange Money or card.",
  },
  fr: {
    title: "HoroHouse — Logements, séjours et hôtels au Cameroun",
    description: "Logements à louer, courts séjours, hôtels et salles de fête à Yaoundé, Douala et partout au Cameroun. Payez par MTN MoMo, Orange Money ou carte.",
  },
};

import { headers } from 'next/headers';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const { title: TITLE, description: DESCRIPTION } = locale === 'fr' ? HOME.fr : HOME.en;
  const headersList = await headers();
  const normalizedPath = headersList.get('x-pathname') || '/';
  const pathSuffix = normalizedPath === '/' ? '' : normalizedPath;

  return {
    metadataBase: new URL("https://www.horohouse.com"),

    title: {
      default: TITLE,
      template: "%s | HoroHouse",
    },

    description: DESCRIPTION,

    authors: [{ name: "HoroHouse", url: APP_URL }],
    creator: "HoroHouse",
    publisher: "HoroHouse",

    alternates: {
      canonical: `https://www.horohouse.com/${locale}${pathSuffix}`,
      languages: {
        en: `/en${pathSuffix}`,
        fr: `/fr${pathSuffix}`,
        'x-default': `/fr${pathSuffix}`,
      },
    },

    category: "travel",

    openGraph: {
      type: "website",
      locale: locale === 'fr' ? 'fr_FR' : locale === 'ar' ? 'ar_SA' : 'en_US',
      alternateLocale: ["en_US", "fr_FR"].filter(l => !l.startsWith(locale)),
      url: `/${locale}${pathSuffix}`,
      siteName: "HoroHouse",
      title: TITLE,
      description: DESCRIPTION,
      images: [
        {
          url: "/og-image.png",
          width: 1200,
          height: 630,
          alt: TITLE,
        },
      ],
    },

    twitter: {
      card: "summary_large_image",
      site: "@HoroHouse",
      creator: "@HoroHouse",
      title: TITLE,
      description: DESCRIPTION,
      images: ["/og-image.png"],
    },

    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },

    verification: {
      google: "googlef7b1bbfb44def362",
    },
  };
}

import { FavoritesProvider } from '@/contexts/FavoritesContext';
import { StudentModeProvider } from '@/contexts/StudentModeContext';
import GoogleAnalytics from "@/components/GoogleAnalytics";
import AppPrompt from "@/components/app/AppPrompt";

import { Language, getLanguageDirection } from '@/lib/i18n';

const fontClassNames = `${jakarta.variable} antialiased`;


const SKIP_LABEL: Record<string, string> = {
  en: 'Skip to content',
  fr: 'Aller au contenu',
  ar: 'تخطي إلى المحتوى',
};

export default async function RootLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  // Per-request CSP nonce from the middleware, for the Analytics inline script
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  const lang = (locale as Language) || 'en';
  const direction = getLanguageDirection(lang);

  return (
    <html lang={lang} dir={direction} suppressHydrationWarning>
      <body className={fontClassNames} suppressHydrationWarning>
        <LanguageProvider initialLocale={lang}>

          <AuthProvider>
            <StudentModeProvider>
              <ChatProviderWrapper>
                <FavoritesProvider>
                {/* First thing a keyboard or screen-reader user reaches: jump past the menu */}
                <a
                  href="#main-content"
                  className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[9999] focus:rounded-full focus:bg-ink focus:px-5 focus:py-2.5 focus:text-white focus:text-sm focus:font-semibold"
                >
                  {SKIP_LABEL[lang] ?? SKIP_LABEL.en}
                </a>
                <NavProgress />
                <ConditionalNavbar />
                <AppPrompt />
                <GoogleAnalytics nonce={nonce} />
                <span id="main-content" tabIndex={-1} className="sr-only" />
                {children}
                <Toasts />
                <ConfirmHost />
                <ConditionalFooter />
                <Analytics />
                <SpeedInsights />
                </FavoritesProvider>
              </ChatProviderWrapper>
            </StudentModeProvider>
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}