import type { Metadata } from "next";
import { Fraunces, Noto_Naskh_Arabic, Readex_Pro } from "next/font/google";
import { notFound } from "next/navigation";

import { ThemeProvider } from "@/components/layout/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { isLocale, locales, rtlLocales } from "@/i18n/config";

import "../globals.css";

// Interface : Readex Pro couvre le latin ET l'arabe avec le même dessin.
const readex = Readex_Pro({
  variable: "--font-readex",
  subsets: ["latin", "arabic"],
});

// Titres : Fraunces (latin) avec repli Noto Naskh Arabic pour l'arabe.
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  axes: ["opsz", "SOFT"],
});

const naskh = Noto_Naskh_Arabic({
  variable: "--font-naskh",
  subsets: ["arabic"],
});

export const metadata: Metadata = {
  title: "AR Menu",
  description: "Menus de restaurant en réalité augmentée",
};

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <html
      lang={locale}
      dir={rtlLocales.includes(locale) ? "rtl" : "ltr"}
      className={`${readex.variable} ${fraunces.variable} ${naskh.variable} h-full antialiased`}
      // next-themes ajoute la classe .dark avant l'hydratation.
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <ThemeProvider>
          <TooltipProvider>{children}</TooltipProvider>
          <Toaster richColors position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  );
}
