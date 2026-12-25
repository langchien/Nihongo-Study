import type * as React from "react"

/**
 * Layout nhóm route `(dashboard)` giữ nguyên cấu trúc đường dẫn URL hiện tại.
 * Toàn bộ AppShell, AppSidebar, SiteHeader và các modal toàn cục đã được hợp nhất tại RootLayout.
 */
export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
