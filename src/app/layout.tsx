import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { LanguageProvider } from "@/components/LanguageProvider";
import { SmoothScrollProvider } from "@/lib/smoothScroll";
import { resolveMetadataBase } from "@/lib/siteConfig";
import PageTransitionShell from "@/components/motion/PageTransitionShell";
import CustomCursor from "@/components/motion/CustomCursor";
import "./globals.css";

const SITE_DESCRIPTION =
  "Custom fursuit workshop. We sculpt, pattern, and sew fursuits straight from your character reference sheet.";
const SOCIAL_TITLE = "FluffNii Studio — Custom Fursuit Maker";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f2e8" },
    { media: "(prefers-color-scheme: dark)", color: "#15120f" },
  ],
};

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: "FluffNii - Custom Fursuit Maker",
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "FluffNii Studio",
    title: SOCIAL_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/images/og-cover.jpg",
        width: 1200,
        height: 630,
        alt: "FluffNii Studio custom fursuit showcase",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SOCIAL_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/images/og-cover.jpg"],
  },
  icons: {
    icon: "/images/favicon.png",
    apple: "/images/favicon.png",
  },
};

const BOOT_THEME_AND_LANG_SCRIPT = `try{var d=document.documentElement;var t=localStorage.getItem('fluffnii-theme');if(t==='dark'||t==='light'){d.dataset.theme=t;}else if(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches){d.dataset.theme='dark';}var l=localStorage.getItem('fluffnii-lang');if(l==='vi'||l==='en'){d.lang=l;d.dataset.lang=l;}}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: BOOT_THEME_AND_LANG_SCRIPT,
          }}
        />
      </head>
      <body className="font-sans bg-[var(--sticker-paper)] text-[var(--sticker-ink)] antialiased selection:bg-[var(--sticker-butter)] selection:text-[var(--sticker-ink)]">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[10000] focus:px-4 focus:py-2 focus:rounded-full focus:border-2 focus:border-[var(--sticker-edge)] focus:bg-[var(--sticker-butter)] focus:text-[var(--sticker-ink)] focus:font-mono focus:text-xs focus:font-bold"
        >
          Skip to main content
        </a>
        <LanguageProvider>
          <SmoothScrollProvider>
            <PageTransitionShell>
              {children}
              <CustomCursor />
            </PageTransitionShell>
          </SmoothScrollProvider>
        </LanguageProvider>
        <Script src="/sakuga-core.js" strategy="lazyOnload" />
      </body>
    </html>
  );
}
