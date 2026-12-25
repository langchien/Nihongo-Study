"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { toast } from "sonner"
import { AppSidebar, type EditableFolder } from "@/components/app-sidebar"
import { SiteHeader } from "@/components/site-header"
import { CommandPalette } from "@/components/command-palette"
import { CreateFolderModal } from "@/components/modals/create-folder-modal"
import { CreateSetModal } from "@/components/modals/create-set-modal"
import { CreateTagModal } from "@/components/modals/create-tag-modal"
import { ShortcutsCheatsheetModal } from "@/components/modals/shortcuts-cheatsheet-modal"
import { KanjiTranslatorFab } from "@/components/translator/kanji-translator-fab"
import { useAppSettings } from "@/components/providers/app-settings-provider"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import {
  EMPTY_SIDEBAR_BADGES,
  type SidebarBadgeCounts,
} from "@/lib/navigation-constants"
import { isEditableTarget } from "@/lib/keyboard"

/** Tên sự kiện toàn cục để kích hoạt công cụ tra từ điển nổi (`Alt+J`). */
export const OPEN_TRANSLATOR_EVENT = "nihongo:open-translator"

const HIDE_TRANSLATOR_PREFIXES = [
  "/study/",
  "/kanji/flashcards",
  "/kanji/quiz",
  "/kanji/print",
] as const

interface AppShellProps {
  children: React.ReactNode
  badges?: SidebarBadgeCounts
}

export function AppShell({
  children,
  badges = EMPTY_SIDEBAR_BADGES,
}: AppShellProps) {
  const pathname = usePathname() || "/"
  const { settings } = useAppSettings()

  // Modals state
  const [commandPaletteOpen, setCommandPaletteOpen] = React.useState(false)
  const [createSetOpen, setCreateSetOpen] = React.useState(false)
  const [createFolderOpen, setCreateFolderOpen] = React.useState(false)
  const [createTagOpen, setCreateTagOpen] = React.useState(false)
  const [shortcutsCheatsheetOpen, setShortcutsCheatsheetOpen] =
    React.useState(false)

  // Edit states
  const [editingFolder, setEditingFolder] =
    React.useState<EditableFolder | null>(null)
  const [targetFolderId, setTargetFolderId] = React.useState<
    string | null | undefined
  >(null)

  const isPrintRoute = pathname.startsWith("/kanji/print")
  const isTranslatorHiddenRoute = HIDE_TRANSLATOR_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  )

  const handleGlobalKeyDown = React.useEffectEvent((event: KeyboardEvent) => {
    if (isPrintRoute || !settings.keyboardShortcuts) {
      return
    }
    if (event.defaultPrevented || event.repeat) {
      return
    }

    // Alt + J: Kích hoạt tra từ điển nổi (không xung đột ô nhập liệu)
    if (
      event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      event.key.toLowerCase() === "j"
    ) {
      if (isEditableTarget(event.target)) {
        return
      }
      event.preventDefault()

      if (isTranslatorHiddenRoute) {
        return
      }

      const selectedText =
        typeof window !== "undefined"
          ? (window.getSelection()?.toString().trim() ?? "")
          : ""

      const customEvent = new CustomEvent(OPEN_TRANSLATOR_EVENT, {
        detail: { text: selectedText },
        cancelable: true,
      })
      const notHandled = window.dispatchEvent(customEvent)
      if (notHandled) {
        toast.info(
          "Công cụ tra từ điển nhanh (Alt+J) đang mở qua tìm kiếm toàn cục.",
          { duration: 2500 }
        )
        setCommandPaletteOpen(true)
      }
      return
    }

    // Bỏ qua các phím đơn khi đang nhập liệu
    if (isEditableTarget(event.target)) {
      return
    }

    // Phím ?: Mở/đóng bảng tra cứu phím tắt hợp nhất
    if (
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      (event.key === "?" || (event.shiftKey && event.code === "Slash"))
    ) {
      event.preventDefault()
      setShortcutsCheatsheetOpen((prev) => !prev)
    }
  })

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => handleGlobalKeyDown(event)
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  // Tự động bypass toàn bộ Shell + FAB cho trang in phiếu luyện viết A4
  if (isPrintRoute) {
    return <>{children}</>
  }

  const handleOpenCreateSet = (folderId?: string) => {
    setTargetFolderId(folderId || null)
    setCreateSetOpen(true)
  }

  const handleOpenCreateFolder = (parentId?: string) => {
    setEditingFolder(null)
    setTargetFolderId(parentId || null)
    setCreateFolderOpen(true)
  }

  const handleEditFolder = (folder: EditableFolder) => {
    setEditingFolder(folder)
    setCreateFolderOpen(true)
  }

  return (
    <div className="bg-background text-foreground selection:bg-primary/20 flex min-h-svh flex-col [--header-height:calc(--spacing(14))]">
      <SidebarProvider className="flex flex-col">
        {/* Full-width sticky header */}
        <SiteHeader
          onOpenSearch={() => setCommandPaletteOpen(true)}
          onOpenCreateSet={() => handleOpenCreateSet()}
          onOpenCreateFolder={() => handleOpenCreateFolder()}
          onOpenCreateTag={() => setCreateTagOpen(true)}
          onOpenShortcuts={() => setShortcutsCheatsheetOpen(true)}
        />

        {/* Sidebar + Main Content Area */}
        <div className="flex flex-1">
          <AppSidebar
            badges={badges}
            onOpenCreateSet={handleOpenCreateSet}
            onOpenCreateFolder={handleOpenCreateFolder}
            onEditFolder={handleEditFolder}
            onOpenShortcuts={() => setShortcutsCheatsheetOpen(true)}
          />

          <SidebarInset className="bg-dot-grid min-h-[calc(100svh-var(--header-height))]">
            <div className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 md:p-8">
              {children}
            </div>
          </SidebarInset>
        </div>
      </SidebarProvider>

      {/* Global Modals & Dialogs */}
      <ShortcutsCheatsheetModal
        open={shortcutsCheatsheetOpen}
        onOpenChange={setShortcutsCheatsheetOpen}
      />

      <CommandPalette
        open={commandPaletteOpen}
        onOpenChange={setCommandPaletteOpen}
        onOpenCreateSet={() => handleOpenCreateSet()}
        onOpenCreateFolder={() => handleOpenCreateFolder()}
      />

      <CreateSetModal
        open={createSetOpen}
        onOpenChange={setCreateSetOpen}
        defaultFolderId={targetFolderId}
        onSuccess={() => {
          window.dispatchEvent(new CustomEvent("refresh-library"))
        }}
      />

      <CreateFolderModal
        open={createFolderOpen}
        onOpenChange={setCreateFolderOpen}
        editFolder={editingFolder}
        defaultParentId={targetFolderId}
        onSuccess={() => {
          window.dispatchEvent(new CustomEvent("refresh-folders"))
          window.dispatchEvent(new CustomEvent("refresh-library"))
        }}
      />

      <CreateTagModal
        open={createTagOpen}
        onOpenChange={setCreateTagOpen}
        onSuccess={() => {
          window.dispatchEvent(new CustomEvent("refresh-tags"))
        }}
      />

      {!isTranslatorHiddenRoute && <KanjiTranslatorFab />}
    </div>
  )
}
