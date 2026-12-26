import type { StudyDomain, StudyMode } from "@/generated/prisma/client"
import { APP_TIMEZONE } from "@/lib/srs/streak"

export interface StudyModeMeta {
  mode: StudyMode
  domain: StudyDomain
  label: string
  shortLabel: string
  icon: string
  color: string
}

export const STUDY_MODE_META: Record<StudyMode, StudyModeMeta> = {
  Flashcard: {
    mode: "Flashcard",
    domain: "VOCAB",
    label: "Flashcard Từ vựng",
    shortLabel: "Flashcard",
    icon: "🃏",
    color: "#3B82F6",
  },
  Learn: {
    mode: "Learn",
    domain: "VOCAB",
    label: "Học thích ứng",
    shortLabel: "Học",
    icon: "📖",
    color: "#6366F1",
  },
  Test: {
    mode: "Test",
    domain: "VOCAB",
    label: "Kiểm tra",
    shortLabel: "Kiểm tra",
    icon: "📝",
    color: "#0EA5E9",
  },
  Match: {
    mode: "Match",
    domain: "VOCAB",
    label: "Ghép thẻ",
    shortLabel: "Ghép thẻ",
    icon: "🧩",
    color: "#EC4899",
  },
  Write: {
    mode: "Write",
    domain: "VOCAB",
    label: "Viết đáp án",
    shortLabel: "Viết",
    icon: "✍️",
    color: "#10B981",
  },
  Listen: {
    mode: "Listen",
    domain: "VOCAB",
    label: "Nghe & viết",
    shortLabel: "Nghe",
    icon: "🎧",
    color: "#06B6D4",
  },
  KanjiFlashcard: {
    mode: "KanjiFlashcard",
    domain: "KANJI",
    label: "Flashcard Kanji",
    shortLabel: "FC Kanji",
    icon: "漢",
    color: "#F59E0B",
  },
  KanjiQuiz: {
    mode: "KanjiQuiz",
    domain: "KANJI",
    label: "Trắc nghiệm Kanji",
    shortLabel: "Quiz Kanji",
    icon: "🎯",
    color: "#EA580C",
  },
  GeminiQuiz: {
    mode: "GeminiQuiz",
    domain: "KANJI",
    label: "Đề ngữ cảnh AI",
    shortLabel: "Gemini Quiz",
    icon: "✨",
    color: "#8B5CF6",
  },
}

export const VOCAB_MODES: StudyMode[] = [
  "Flashcard",
  "Learn",
  "Test",
  "Match",
  "Write",
  "Listen",
]

export const KANJI_MODES: StudyMode[] = [
  "KanjiFlashcard",
  "KanjiQuiz",
  "GeminiQuiz",
]

export const DOMAIN_LABELS: Record<StudyDomain, string> = {
  VOCAB: "Từ vựng",
  KANJI: "Kanji",
}

/**
 * Định dạng thời lượng từ GIÂY (đúng 1 lần chia 60 duy nhất).
 * - 0s -> "0 phút" (hoặc "0 giây" nếu zeroAsSeconds = true)
 * - 1..59s -> "45 giây"
 * - 60..3599s -> "12 phút" (hoặc "2 phút 15 giây" khi detailed = true và < 10 phút)
 * - >= 3600s -> "1 giờ 25 phút" hoặc "2 giờ"
 */
export function formatDurationFromSeconds(
  rawSeconds: number,
  options?: { detailed?: boolean; zeroAsSeconds?: boolean }
): string {
  const safeSeconds = Math.max(
    0,
    Math.round(Number.isFinite(rawSeconds) ? rawSeconds : 0)
  )
  if (safeSeconds === 0) {
    return options?.zeroAsSeconds ? "0 giây" : "0 phút"
  }
  if (safeSeconds < 60) {
    return `${safeSeconds} giây`
  }

  const totalMinutes = Math.floor(safeSeconds / 60)
  const remainingSeconds = safeSeconds % 60

  if (totalMinutes < 60) {
    if (options?.detailed && totalMinutes < 10 && remainingSeconds > 0) {
      return `${totalMinutes} phút ${remainingSeconds} giây`
    }
    const roundedMinutes = Math.round(safeSeconds / 60)
    return `${roundedMinutes} phút`
  }

  const hours = Math.floor(safeSeconds / 3600)
  const mins = Math.round((safeSeconds % 3600) / 60)
  if (mins === 60) {
    return `${hours + 1} giờ`
  }
  if (mins === 0) {
    return `${hours} giờ`
  }
  return `${hours} giờ ${mins} phút`
}

/** Chuyển "YYYY-MM-DD" sang "DD/MM/YYYY" */
export function formatDateKeyVi(dateKey: string): string {
  const parts = dateKey.split("-")
  if (parts.length !== 3) return dateKey
  return `${parts[2]}/${parts[1]}/${parts[0]}`
}

/** Chuyển "YYYY-MM-DD" sang "DD/MM" */
export function formatDateKeyShort(dateKey: string): string {
  const parts = dateKey.split("-")
  if (parts.length !== 3) return dateKey
  return `${parts[2]}/${parts[1]}`
}

/** Chuyển ISO timestamp sang ngày giờ chuẩn múi giờ Asia/Ho_Chi_Minh */
export function formatSessionTimestampVi(isoString: string): string {
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return isoString
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: APP_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date)
}
