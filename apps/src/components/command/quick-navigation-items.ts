import {
  BarChart3,
  BookmarkX,
  BookOpen,
  Calendar,
  CircleHelp,
  ClipboardCheck,
  Layers,
  LayoutDashboard,
  Library,
  Settings,
  Tag,
  UploadCloud,
} from "lucide-react"
import type * as React from "react"

export interface QuickNavigationItem {
  label: string
  description: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  group: "overview" | "kanji" | "vocab" | "system"
  keywords: string[]
}

/**
 * Chuẩn hóa tiếng Việt phía client để lọc nhanh nhóm Điều hướng nhanh không dấu.
 */
export function normalizeClientSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .trim()
}

export const QUICK_NAVIGATION_ITEMS: QuickNavigationItem[] = [
  {
    label: "Tổng quan",
    description: "Bảng điều khiển học tập & tiến độ ngày",
    href: "/",
    icon: LayoutDashboard,
    group: "overview",
    keywords: ["dashboard", "trang chu", "tong quan", "home", "streak"],
  },
  {
    label: "Học chữ mới Kanji",
    description: "Chiết tự Hán Việt, bộ thủ & nét viết KanjiVG",
    href: "/kanji",
    icon: BookOpen,
    group: "kanji",
    keywords: [
      "kanji",
      "hoc kanji",
      "han viet",
      "bo thu",
      "net viet",
      "chu han",
    ],
  },
  {
    label: "Flashcard Kanji",
    description: "Ôn tập chữ Hán & từ ghép theo SRS SM-2",
    href: "/kanji/flashcards",
    icon: Layers,
    group: "kanji",
    keywords: ["flashcard kanji", "the kanji", "srs kanji", "on tap kanji"],
  },
  {
    label: "Trắc nghiệm Kanji",
    description: "6 dạng câu hỏi tự sinh & Bộ đề Gemini Quiz",
    href: "/kanji/quiz",
    icon: ClipboardCheck,
    group: "kanji",
    keywords: ["trac nghiem", "quiz kanji", "gemini", "kiem tra kanji"],
  },
  {
    label: "Thư viện bộ thẻ",
    description: "Quản lý bộ thẻ từ vựng & ngữ pháp",
    href: "/library",
    icon: Library,
    group: "vocab",
    keywords: ["thu vien", "bo the", "tu vung", "library", "sets"],
  },
  {
    label: "Nhãn phân loại",
    description: "Xem và học thẻ từ vựng theo nhãn",
    href: "/tags",
    icon: Tag,
    group: "vocab",
    keywords: ["nhan", "tags", "phan loai"],
  },
  {
    label: "Sổ tay lỗi sai",
    description: "Ôn khắc phục lỗi sai Kanji, từ ghép & từ vựng",
    href: "/mistakes",
    icon: BookmarkX,
    group: "overview",
    keywords: ["so loi sai", "mistakes", "hay sai", "khac phuc"],
  },
  {
    label: "Lịch ôn tập SRS",
    description: "Theo dõi lịch thẻ đến hạn cả 2 mảng",
    href: "/calendar",
    icon: Calendar,
    group: "overview",
    keywords: ["lich srs", "lich on tap", "calendar", "den han"],
  },
  {
    label: "Thống kê học tập",
    description: "Biểu đồ 365 ngày, hiệu suất & lịch sử phiên học",
    href: "/stats",
    icon: BarChart3,
    group: "overview",
    keywords: ["thong ke", "stats", "heatmap", "bieu do", "tien do"],
  },
  {
    label: "Nhập / Xuất & Sao lưu",
    description: "Import bài Kanji, từ vựng & Backup/Restore v3",
    href: "/import-export",
    icon: UploadCloud,
    group: "system",
    keywords: [
      "nhap xuat",
      "import",
      "export",
      "backup",
      "sao luu",
      "khoi phuc",
    ],
  },
  {
    label: "Cài đặt",
    description: "Giao diện, phông chữ, TTS & phím tắt",
    href: "/settings",
    icon: Settings,
    group: "system",
    keywords: ["cai dat", "settings", "giao dien", "tts", "phim tat", "font"],
  },
  {
    label: "Hướng dẫn sử dụng",
    description: "Tài liệu quy trình học, SM-2 & bảng phím tắt",
    href: "/guide",
    icon: CircleHelp,
    group: "system",
    keywords: ["huong dan", "guide", "help", "tro giup"],
  },
]

export function filterQuickNavigation(query: string): QuickNavigationItem[] {
  const norm = normalizeClientSearch(query)
  if (!norm) return QUICK_NAVIGATION_ITEMS

  return QUICK_NAVIGATION_ITEMS.filter((item) => {
    if (normalizeClientSearch(item.label).includes(norm)) return true
    if (normalizeClientSearch(item.description).includes(norm)) return true
    if (item.href.toLowerCase().includes(norm)) return true
    return item.keywords.some((kw) => normalizeClientSearch(kw).includes(norm))
  })
}
