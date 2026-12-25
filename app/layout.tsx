import type { Metadata } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { I18nProvider } from "@/components/i18n-provider";
import { PrinterProvider } from "@/components/printer-provider";
import { getLocale } from "@/server/i18n";
import { getPrinter } from "@/server/modules/settings/printer";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  title: {
    default: "an-nafi",
    template: "%s | an-nafi",
  },
  description: "Laundry management for an-nafi.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [locale, printer] = await Promise.all([getLocale(), getPrinter()]);
  return (
    <html
      lang={locale}
      className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable} h-full antialiased`}
      data-paper={printer.paper}
    >
      {/* Browser extensions (e.g. ColorZilla) add attributes to <body> before React loads. */}
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <I18nProvider locale={locale}>
          <PrinterProvider value={printer}>{children}</PrinterProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
