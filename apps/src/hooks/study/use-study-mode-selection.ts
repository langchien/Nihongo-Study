"use client"

import * as React from "react"
import {
  Layers,
  BrainCircuit,
  Pencil,
  CheckSquare,
  Sparkles,
  Headphones,
} from "lucide-react"
import type { StudyModeItem } from "@/components/study/mode-selection"
import {
  buildStudyQueryString,
  type VocabStatusFilter,
  type VocabTargetMode,
} from "@/lib/study/session-params"

export interface UseStudyModeSelectionOptions {
  basePath?: string
  targetMode?: VocabTargetMode
  cardIds?: string[]
  initialTagId?: string | null
  initialStatus?: VocabStatusFilter
  scopeLabel?: string | null
}

export function useStudyModeSelection(
  setId?: string,
  options?: UseStudyModeSelectionOptions
) {
  const [isShuffle, setIsShuffle] = React.useState(false)
  const [isReverse, setIsReverse] = React.useState(false)
  const [selectedStatus, setSelectedStatus] = React.useState<string>(
    options?.initialStatus ?? "All"
  )
  const [selectedTagId, setSelectedTagId] = React.useState<string>(
    options?.initialTagId ?? "All"
  )

  const basePath =
    options?.basePath ?? (setId ? `/study/${setId}` : "/study/session")

  const queryString = React.useMemo(
    () =>
      buildStudyQueryString({
        targetMode: options?.targetMode,
        cardIds: options?.cardIds,
        tagId: selectedTagId !== "All" ? selectedTagId : null,
        status: selectedStatus,
        shuffle: isShuffle,
        reverse: isReverse,
        scopeLabel: options?.scopeLabel,
      }),
    [
      options?.targetMode,
      options?.cardIds,
      options?.scopeLabel,
      selectedTagId,
      selectedStatus,
      isShuffle,
      isReverse,
    ]
  )

  const studyModes: StudyModeItem[] = React.useMemo(
    () => [
      {
        id: "flashcard",
        title: "Flashcard (SM-2 4 nút)",
        desc: "Lật thẻ 3D, tự đánh giá Quên/Khó/Được/Dễ theo lịch SM-2, lặp lại thẻ sai và Hoàn tác (Z).",
        icon: Layers,
        href: `${basePath}/flashcard${queryString}`,
        color: "from-blue-600 to-indigo-600",
        badge: "Phổ biến nhất",
        accent: "text-blue-500",
        bgHover: "hover:border-blue-500/50",
      },
      {
        id: "learn",
        title: "Learn (Học thích ứng)",
        desc: "Thuật toán học thông minh kết hợp Trắc nghiệm, Đúng/Sai và Điền từ, tự động ghi lỗi sai.",
        icon: BrainCircuit,
        href: `${basePath}/learn${queryString}`,
        color: "from-emerald-600 to-teal-600",
        badge: "Hiệu quả cao",
        accent: "text-emerald-500",
        bgHover: "hover:border-emerald-500/50",
      },
      {
        id: "write",
        title: "Write (Luyện viết)",
        desc: "Gõ từ vựng tiếng Nhật kèm gợi ý đa cấp, so khớp thông minh và nút Override khi gõ đồng nghĩa.",
        icon: Pencil,
        href: `${basePath}/write${queryString}`,
        color: "from-amber-500 to-orange-600",
        badge: "Ghi nhớ sâu",
        accent: "text-amber-500",
        bgHover: "hover:border-amber-500/50",
      },
      {
        id: "test",
        title: "Test (Kiểm tra)",
        desc: "Bài thi tổng hợp với đồng hồ đếm ngược, tùy chỉnh số lượng câu hỏi và lưu lịch sử phiên học.",
        icon: CheckSquare,
        href: `${basePath}/test${queryString}`,
        color: "from-purple-600 to-pink-600",
        badge: "Đánh giá",
        accent: "text-purple-500",
        bgHover: "hover:border-purple-500/50",
      },
      {
        id: "match",
        title: "Match (Ghép đôi)",
        desc: "Trò chơi nối từ vựng tiếng Nhật với nghĩa tiếng Việt, đua kỷ lục thời gian và cộng giờ học.",
        icon: Sparkles,
        href: `${basePath}/match${queryString}`,
        color: "from-rose-500 to-red-600",
        badge: "Trò chơi",
        accent: "text-rose-500",
        bgHover: "hover:border-rose-500/50",
      },
      {
        id: "listen",
        title: "Listen (Luyện nghe)",
        desc: "Nghe phát âm tiếng Nhật với tốc độ 0.5x–1.2x và gõ lại để nâng cao phản xạ âm thanh.",
        icon: Headphones,
        href: `${basePath}/listen${queryString}`,
        color: "from-cyan-500 to-blue-600",
        badge: "Luyện nghe",
        accent: "text-cyan-500",
        bgHover: "hover:border-cyan-500/50",
      },
    ],
    [basePath, queryString]
  )

  return {
    isShuffle,
    setIsShuffle,
    isReverse,
    setIsReverse,
    selectedStatus,
    setSelectedStatus,
    selectedTagId,
    setSelectedTagId,
    studyModes,
  }
}
