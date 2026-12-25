"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { globalSearchAction } from "@/actions/search"
import { useOptionalAppSettings } from "@/components/providers/app-settings-provider"
import type { SearchResultGroups } from "@/lib/dal/search"
import type { CommandPaletteProps } from "@/types/command-palette"
import { filterQuickNavigation } from "./quick-navigation-items"

const SEARCH_DEBOUNCE_MS = 220
const SEARCH_LIMIT_PER_GROUP = 6

export function useCommandPalette({
  open,
  onOpenChange,
  onOpenCreateSet,
  onOpenCreateFolder,
}: CommandPaletteProps) {
  const router = useRouter()
  const settings = useOptionalAppSettings()

  const [query, setQuery] = React.useState("")
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [results, setResults] = React.useState<SearchResultGroups | null>(null)

  const requestIdRef = React.useRef(0)

  // Phím tắt toàn cục ⌘K / Ctrl+K (chỉ đăng ký 1 listener duy nhất; Esc do Base UI Dialog quản lý)
  const handleToggleShortcut = React.useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.repeat) return
    if (
      (event.metaKey || event.ctrlKey) &&
      !event.altKey &&
      !event.shiftKey &&
      event.key.toLowerCase() === "k"
    ) {
      if (!open && !settings.keyboardShortcuts) {
        return
      }
      event.preventDefault()
      onOpenChange(!open)
    }
  })

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => handleToggleShortcut(event)
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  // Xóa trạng thái & hủy kết quả request đang bay khi đóng hộp thoại
  React.useEffect(() => {
    if (!open) {
      requestIdRef.current += 1
      setQuery("")
      setResults(null)
      setError(null)
      setLoading(false)
    }
  }, [open])

  // Tìm kiếm server-side với debounce 220ms + monotonic counter chống race condition
  React.useEffect(() => {
    if (!open) return

    const trimmedQuery = query.trim()
    if (!trimmedQuery) {
      requestIdRef.current += 1
      setResults(null)
      setError(null)
      setLoading(false)
      return
    }

    const currentRequestId = ++requestIdRef.current
    setLoading(true)
    setError(null)

    const timer = window.setTimeout(async () => {
      try {
        const res = await globalSearchAction(
          trimmedQuery,
          SEARCH_LIMIT_PER_GROUP
        )
        if (requestIdRef.current !== currentRequestId) return

        if (res.ok) {
          setResults(res.data.results)
          setError(null)
        } else {
          setResults(null)
          setError(res.error)
        }
      } catch (err) {
        if (requestIdRef.current !== currentRequestId) return
        console.error("[command-palette] Lỗi tìm kiếm:", err)
        setResults(null)
        setError("Không thể thực hiện tìm kiếm lúc này.")
      } finally {
        if (requestIdRef.current === currentRequestId) {
          setLoading(false)
        }
      }
    }, SEARCH_DEBOUNCE_MS)

    return () => {
      window.clearTimeout(timer)
    }
  }, [open, query])

  const handleSelect = React.useCallback(
    (url: string) => {
      onOpenChange(false)
      router.push(url)
    },
    [onOpenChange, router]
  )

  const handleCreateSet = React.useCallback(() => {
    onOpenChange(false)
    onOpenCreateSet?.()
  }, [onOpenChange, onOpenCreateSet])

  const handleCreateFolder = React.useCallback(() => {
    onOpenChange(false)
    onOpenCreateFolder?.()
  }, [onOpenChange, onOpenCreateFolder])

  const clearQuery = React.useCallback(() => {
    setQuery("")
  }, [])

  const trimmedQuery = query.trim()
  const hasQuery = trimmedQuery.length > 0

  const matchedNavItems = React.useMemo(
    () => filterQuickNavigation(trimmedQuery),
    [trimmedQuery]
  )

  const hasDbResults = Boolean(
    results &&
      (results.kanjis.length > 0 ||
        results.compounds.length > 0 ||
        results.lessons.length > 0 ||
        results.sets.length > 0 ||
        results.cards.length > 0 ||
        results.folders.length > 0 ||
        results.lessonFolders.length > 0 ||
        results.tags.length > 0)
  )

  const hasAnyResults = hasDbResults || matchedNavItems.length > 0

  return {
    query,
    trimmedQuery,
    hasQuery,
    setQuery,
    clearQuery,
    loading,
    error,
    results,
    matchedNavItems,
    hasDbResults,
    hasAnyResults,
    handleSelect,
    handleCreateSet,
    handleCreateFolder,
  }
}
