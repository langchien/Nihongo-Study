"use client"

import { ModeToggle } from "@/components/mode-toggle"
import { SearchForm } from "@/components/search-form"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Separator } from "@/components/ui/separator"
import { useSidebar } from "@/components/ui/sidebar"
import { APP_NAME } from "@/types"
import {
  BookOpen,
  FolderPlus,
  Keyboard,
  PanelLeft,
  Plus,
  Tag,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

interface SiteHeaderProps {
  onOpenSearch: () => void
  onOpenCreateSet: () => void
  onOpenCreateFolder: () => void
  onOpenCreateTag: () => void
  onOpenShortcuts?: () => void
}

export function getPageTitle(pathname: string): {
  parent?: string
  title: string
} {
  if (pathname === "/" || pathname === "/dashboard") {
    return { title: "Tổng quan" }
  }
  if (pathname === "/kanji") {
    return { parent: "Kanji Hán Việt", title: "Học chữ mới" }
  }
  if (pathname.startsWith("/kanji/flashcards")) {
    return { parent: "Kanji Hán Việt", title: "Flashcard SM-2" }
  }
  if (pathname.startsWith("/kanji/quiz")) {
    return { parent: "Kanji Hán Việt", title: "Trắc nghiệm Kanji" }
  }
  if (pathname.startsWith("/library")) {
    return { parent: "Từ vựng", title: "Thư viện bộ thẻ" }
  }
  if (pathname.startsWith("/sets")) {
    return { parent: "Từ vựng", title: "Chi tiết bộ thẻ" }
  }
  if (pathname.startsWith("/tags")) {
    return { parent: "Từ vựng", title: "Nhãn phân loại" }
  }
  if (
    pathname === "/mistakes" ||
    pathname.startsWith("/mistakes/") ||
    pathname === "/study/mistakes"
  ) {
    return { parent: "Tổng quan", title: "Sổ tay lỗi sai" }
  }
  if (pathname.startsWith("/study")) {
    return { parent: "Từ vựng", title: "Luyện tập bộ thẻ" }
  }
  if (pathname.startsWith("/calendar")) {
    return { parent: "Tổng quan", title: "Lịch ôn tập SRS" }
  }
  if (pathname.startsWith("/stats")) {
    return { parent: "Tổng quan", title: "Thống kê học tập" }
  }
  if (pathname.startsWith("/import-export")) {
    return { parent: "Hệ thống", title: "Nhập / Xuất & Sao lưu" }
  }
  if (pathname.startsWith("/settings")) {
    return { parent: "Hệ thống", title: "Cài đặt ứng dụng" }
  }
  if (pathname.startsWith("/guide")) {
    return { parent: "Hệ thống", title: "Hướng dẫn sử dụng" }
  }
  return { title: APP_NAME }
}

export function SiteHeader({
  onOpenSearch,
  onOpenCreateSet,
  onOpenCreateFolder,
  onOpenCreateTag,
  onOpenShortcuts,
}: SiteHeaderProps) {
  const { toggleSidebar } = useSidebar()
  const pathname = usePathname() || "/"
  const pageInfo = getPageTitle(pathname)

  return (
    <header className="bg-background/95 sticky top-0 z-50 flex h-(--header-height) w-full items-center border-b backdrop-blur-md">
      <div className="flex w-full items-center justify-between gap-3 px-4">
        {/* Left Side: Toggle Sidebar + Brand + Breadcrumbs */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <Button
            className="size-8 cursor-pointer"
            variant="ghost"
            size="icon"
            onClick={toggleSidebar}
            title="Đóng / mở sidebar (Ctrl+B)"
          >
            <PanelLeft className="size-4" />
            <span className="sr-only">Đóng hoặc mở thanh điều hướng</span>
          </Button>

          <Separator
            orientation="vertical"
            className="h-4 data-vertical:h-4 data-vertical:self-auto"
          />

          {/* Brand Logo */}
          <Link href="/" className="flex shrink-0 items-center gap-2">
            <div className="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-lg text-xs font-bold shadow-xs">
              日
            </div>
            <div className="hidden flex-col sm:flex">
              <span className="text-foreground text-xs font-bold tracking-tight">
                {APP_NAME}
              </span>
              <span className="text-muted-foreground text-[9px] leading-none">
                日本語 · Hán Việt
              </span>
            </div>
          </Link>

          <Separator
            orientation="vertical"
            className="hidden h-4 data-vertical:h-4 data-vertical:self-auto md:block"
          />

          {/* Breadcrumb Navigation */}
          <Breadcrumb className="hidden min-w-0 md:block">
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink render={<Link href="/" />}>
                  Trang chủ
                </BreadcrumbLink>
              </BreadcrumbItem>
              {pageInfo.parent && (
                <>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <span className="text-muted-foreground">
                      {pageInfo.parent}
                    </span>
                  </BreadcrumbItem>
                </>
              )}
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage className="truncate">
                  {pageInfo.title}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>

        {/* Right Side: Global Search + Quick Create + ModeToggle + Shortcuts */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <SearchForm
            onOpenSearch={onOpenSearch}
            className="w-36 sm:w-56 md:w-64"
          />

          {/* Quick Create Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  size="sm"
                  className="cursor-pointer gap-1.5 shadow-xs"
                />
              }
            >
              <Plus className="size-4" />
              <span className="hidden sm:inline">Tạo mới</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 rounded-xl">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Tạo nội dung mới</DropdownMenuLabel>
                <DropdownMenuItem
                  onClick={onOpenCreateSet}
                  className="cursor-pointer gap-2"
                >
                  <BookOpen className="text-primary size-4" />
                  <span>Bộ thẻ mới</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={onOpenCreateFolder}
                  className="cursor-pointer gap-2"
                >
                  <FolderPlus className="text-info size-4" />
                  <span>Thư mục mới</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={onOpenCreateTag}
                  className="cursor-pointer gap-2"
                >
                  <Tag className="text-warning size-4" />
                  <span>Nhãn phân loại mới</span>
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <ModeToggle />

          {onOpenShortcuts && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onOpenShortcuts}
              title="Bảng phím tắt (?)"
              className="text-muted-foreground hover:text-foreground hidden cursor-pointer sm:inline-flex"
            >
              <Keyboard className="size-4" />
              <span className="sr-only">Bảng phím tắt</span>
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}
