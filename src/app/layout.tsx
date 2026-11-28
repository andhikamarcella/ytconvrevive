import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "YTConv — Konverter YouTube ke MP3 & MP4 Cepat",
  description:
    "Konversi dan unduh video YouTube menjadi MP3 (128/192/320 kbps) dan MP4 (360p/720p/1080p) secara streaming tanpa penyimpanan server.",
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('ytconv-theme');
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (saved === 'dark' || (!saved && prefersDark)) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen font-sans selection:bg-rose-500/20 selection:text-rose-600 dark:selection:text-rose-300">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
