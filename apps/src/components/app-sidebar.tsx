"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BarChart3,
  BookmarkX,
  BookOpen,
  Calendar,
  CircleHelp,
  ClipboardCheck,
  Keyboard,
  Layers,
  LayoutDashboard,
  Library,
  Plus,
  Settings,
  Tag,
  UploadCloud,
} from "lucide-react"
import { NavFolders } from "@/components/nav-folders"
import { Kbd } from "@/components/ui/kbd"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
} from "@/components/ui/sidebar"
import {
  EMPTY_SIDEBAR_BADGES,
  type SidebarBadgeCounts,
} from "@/lib/navigation-constants"

interface SidebarLinkItem {
  title: string
  url: string
  icon: React.ComponentType<{ className?: string }>
  badge?: number
  badgeVariant?: "default" | "destructive"
  matchActive: (pathname: string) => boolean
}

export interface EditableFolder {
  id: string
  name: string
  description?: string | null
  parentId?: string | null
}

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  badges?: SidebarBadgeCounts
  onOpenCreateSet?: (folderId?: string) => void
  onOpenCreateFolder?: (parentId?: string) => void
  onEditFolder?: (folder: EditableFolder) => void
  onOpenShortcuts?: () => void
}

function formatBadgeCount(count: number): string {
  if (count > 99) return "99+"
  return String(count)
}

function SidebarNavSection({
  label,
  items,
  pathname,
}: {
  label: string
  items: SidebarLinkItem[]
  pathname: string
}) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => {
            const Icon = item.icon
            const isActive = item.matchActive(pathname)
            const hasBadge = typeof item.badge === "number" && item.badge > 0

            return (
              <SidebarMenuItem key={item.url}>
                <SidebarMenuButton
                  tooltip={item.title}
                  isActive={isActive}
                  render={<Link href={item.url} />}
                >
                  <Icon className="size-4 shrink-0" />
                  <span>{item.title}</span>
                </SidebarMenuButton>
                {hasBadge && (
                  <SidebarMenuBadge
                    className={
                      item.badgeVariant === "destructive"
                        ? "bg-destructive/15 text-destructive font-semibold"
                        : "bg-primary/15 text-primary font-semibold"
                    }
                  >
                    {formatBadgeCount(item.badge!)}
                  </SidebarMenuBadge>
                )}
              </SidebarMenuItem>
            )
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

export function AppSidebar({
  badges = EMPTY_SIDEBAR_BADGES,
  onOpenCreateSet,
  onOpenCreateFolder,
  onEditFolder,
  onOpenShortcuts,
  ...props
}: AppSidebarProps) {
  const pathname = usePathname() || "/"

  // Nhóm 1: Tổng quan & Đích ôn tập chung
  const overviewItems: SidebarLinkItem[] = [
    {
      title: "Tổng quan",
      url: "/",
      icon: LayoutDashboard,
      matchActive: (p) => p === "/" || p === "/dashboard",
    },
    {
      title: "Lịch ôn tập SRS",
      url: "/calendar",
      icon: Calendar,
      badge: badges.srsDueCount,
      matchActive: (p) => p === "/calendar" || p.startsWith("/calendar/"),
    },
    {
      title: "Sổ tay lỗi sai",
      url: "/mistakes",
      icon: BookmarkX,
      badge: badges.activeMistakeCount,
      badgeVariant: "destructive",
      matchActive: (p) =>
        p === "/mistakes" ||
        p.startsWith("/mistakes/") ||
        p === "/study/mistakes",
    },
    {
      title: "Thống kê",
      url: "/stats",
      icon: BarChart3,
      matchActive: (p) => p === "/stats" || p.startsWith("/stats/"),
    },
  ]

  // Nhóm 2: Phân hệ Kanji Hán Việt
  const kanjiItems: SidebarLinkItem[] = [
    {
      title: "Học chữ mới",
      url: "/kanji",
      icon: BookOpen,
      matchActive: (p) => p === "/kanji",
    },
    {
      title: "Flashcard Kanji",
      url: "/kanji/flashcards",
      icon: Layers,
      badge: badges.kanjiDueCount,
      matchActive: (p) =>
        p === "/kanji/flashcards" || p.startsWith("/kanji/flashcards/"),
    },
    {
      title: "Trắc nghiệm Kanji",
      url: "/kanji/quiz",
      icon: ClipboardCheck,
      matchActive: (p) =>
        p === "/kanji/quiz" || p.startsWith("/kanji/quiz/"),
    },
  ]

  // Nhóm 3: Phân hệ Từ vựng & Ngữ pháp
  const vocabItems: SidebarLinkItem[] = [
    {
      title: "Thư viện bộ thẻ",
      url: "/library",
      icon: Library,
      badge: badges.vocabDueCount,
      matchActive: (p) =>
        p === "/library" ||
        p.startsWith("/library/") ||
        p.startsWith("/sets/") ||
        (p.startsWith("/study/") && p !== "/study/mistakes"),
    },
    {
      title: "Nhãn phân loại",
      url: "/tags",
      icon: Tag,
      matchActive: (p) => p === "/tags" || p.startsWith("/tags/"),
    },
  ]

  // Nhóm 4: Dữ liệu & Hệ thống
  const systemItems: SidebarLinkItem[] = [
    {
      title: "Nhập / Xuất & Sao lưu",
      url: "/import-export",
      icon: UploadCloud,
      matchActive: (p) =>
        p === "/import-export" || p.startsWith("/import-export/"),
    },
    {
      title: "Cài đặt",
      url: "/settings",
      icon: Settings,
      matchActive: (p) => p === "/settings" || p.startsWith("/settings/"),
    },
    {
      title: "Hướng dẫn",
      url: "/guide",
      icon: CircleHelp,
      matchActive: (p) => p === "/guide" || p.startsWith("/guide/"),
    },
  ]

  return (
    <Sidebar
      collapsible="icon"
      className="top-(--header-height) h-[calc(100svh-var(--header-height))]!"
      {...props}
    >
      <SidebarHeader className="p-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              onClick={() => onOpenCreateSet?.()}
              tooltip="Tạo bộ thẻ mới"
              className="bg-primary/10 text-primary hover:bg-primary/15 cursor-pointer justify-center font-semibold transition-colors group-data-[collapsible=icon]:p-0!"
            >
              <Plus className="size-4 shrink-0" />
              <span className="truncate group-data-[collapsible=icon]:hidden">
                Tạo bộ thẻ mới
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {/* Nhóm 1: Tổng quan */}
        <SidebarNavSection
          label="Tổng quan"
          items={overviewItems}
          pathname={pathname}
        />

        <SidebarSeparator />

        {/* Nhóm 2: Kanji Hán Việt */}
        <SidebarNavSection
          label="Kanji Hán Việt"
          items={kanjiItems}
          pathname={pathname}
        />

        <SidebarSeparator />

        {/* Nhóm 3: Từ vựng & Cây thư mục */}
        <SidebarNavSection
          label="Từ vựng & Ngữ pháp"
          items={vocabItems}
          pathname={pathname}
        />
        <NavFolders
          onOpenCreateSet={onOpenCreateSet}
          onOpenCreateFolder={onOpenCreateFolder}
          onEditFolder={onEditFolder}
        />

        <SidebarSeparator />

        {/* Nhóm 4: Dữ liệu & Hệ thống */}
        <SidebarGroup>
          <SidebarGroupLabel>Dữ liệu &amp; Hệ thống</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {systemItems.map((item) => {
                const Icon = item.icon
                return (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      tooltip={item.title}
                      isActive={item.matchActive(pathname)}
                      render={<Link href={item.url} />}
                    >
                      <Icon className="size-4 shrink-0" />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
              {onOpenShortcuts && (
                <SidebarMenuItem>
                  <SidebarMenuButton
                    tooltip="Bảng phím tắt (?)"
                    onClick={onOpenShortcuts}
                  >
                    <Keyboard className="size-4 shrink-0" />
                    <span>Bảng phím tắt</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="group-data-[collapsible=icon]:hidden">
        <div className="bg-sidebar-accent/60 text-muted-foreground flex items-center justify-between rounded-xl px-3 py-2 text-xs">
          <span>Đóng/mở thanh bên</span>
          <Kbd>Ctrl + B</Kbd>
        </div>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  )
}
