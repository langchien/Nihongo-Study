"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes"
import { isEditableTarget } from "@/lib/keyboard"
import { useAppSettings } from "@/components/providers/app-settings-provider"

/**
 * Phím tắt toàn cục `D` chuyển đổi nhanh chế độ Sáng / Tối.
 * Tự động bỏ qua khi đang nhập liệu hoặc khi người dùng tắt phím tắt trong AppSettings.
 */
function ThemeHotkey() {
  const { resolvedTheme, setTheme } = useTheme()
  const { settings } = useAppSettings()

  const handleKeyDown = React.useEffectEvent((event: KeyboardEvent) => {
    if (!settings.keyboardShortcuts) {
      return
    }
    if (event.defaultPrevented || event.repeat) {
      return
    }
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return
    }
    if (event.key.toLowerCase() !== "d") {
      return
    }
    if (isEditableTarget(event.target)) {
      return
    }

    event.preventDefault()
    setTheme(resolvedTheme === "dark" ? "light" : "dark")
  })

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      handleKeyDown(event)
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  return null
}

/**
 * Provider quản lý chế độ Dark/Light cho toàn ứng dụng kèm phím tắt `D`.
 */
export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      {...props}
    >
      <ThemeHotkey />
      {children}
    </NextThemesProvider>
  )
}
