import type * as React from "react"
import type { Metadata } from "next"
import { Inter, Noto_Sans, Noto_Sans_JP } from "next/font/google"
import { AppShell } from "@/components/app-shell"
import { AppSettingsProvider } from "@/components/providers/app-settings-provider"
import { QueryProvider } from "@/components/providers/query-provider"
import { ThemeProvider } from "@/components/providers/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { getSidebarBadgeCounts } from "@/lib/dal/navigation"
import { getAppSettingsSafe } from "@/lib/dal/settings"
import "./globals.css"

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "vietnamese"],
  display: "swap",
})

const notoSans = Noto_Sans({
  variable: "--font-noto-sans",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
})

const notoSansJP = Noto_Sans_JP({
  variable: "--font-jp-noto",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  display: "swap",
})

export const metadata: Metadata = {
  title: {
    default: "Nihongo Study — Học Tiếng Nhật & Kanji Hán Việt",
    template: "%s | Nihongo Study",
  },
  description:
    "Ứng dụng học tiếng Nhật hợp nhất cục bộ: Từ vựng, Ngữ pháp, Kanji Hán Việt chiết tự, luyện viết KanjiVG và lặp lại ngắt quãng SM-2.",
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const [settings, badges] = await Promise.all([
    getAppSettingsSafe(),
    getSidebarBadgeCounts(),
  ])

  return (
    <html
      lang="vi"
      suppressHydrationWarning
      data-font-size={settings.fontSize}
      data-jp-font={settings.japaneseFont}
      className={`${inter.variable} ${notoSans.variable} ${notoSansJP.variable} h-full antialiased`}
    >
      <body className="bg-background text-foreground flex min-h-full flex-col font-sans">
        <AppSettingsProvider initialSettings={settings}>
          <ThemeProvider
            attribute="class"
            defaultTheme={settings.theme}
            enableSystem
            disableTransitionOnChange
          >
            <QueryProvider>
              <TooltipProvider>
                <AppShell badges={badges}>{children}</AppShell>
              </TooltipProvider>
              <Toaster />
            </QueryProvider>
          </ThemeProvider>
        </AppSettingsProvider>
      </body>
    </html>
  )
}
