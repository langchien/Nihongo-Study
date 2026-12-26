/**
 * Các hằng số và kiểu dữ liệu cốt lõi cho Nihongo Study
 */

export const APP_NAME = "Nihongo Study" as const
export const APP_TITLE =
  "Nihongo Study — Học Tiếng Nhật & Kanji Hán Việt" as const

/**
 * Cấp độ năng lực Nhật ngữ JLPT
 */
export const JLPT_LEVELS = ["N5", "N4", "N3", "N2", "N1"] as const
export type JLPTLevel = (typeof JLPT_LEVELS)[number]

/**
 * Phân loại từ vựng và ngữ pháp tiếng Nhật
 */
export const WORD_TYPES = [
  "Noun",
  "Verb",
  "IAdjective",
  "NaAdjective",
  "Adverb",
  "Kanji",
  "Grammar",
  "Other",
] as const
export type WordType = (typeof WORD_TYPES)[number]

/**
 * Trạng thái thẻ trong thuật toán Spaced Repetition (SRS)
 */
export const CARD_STATUSES = ["New", "Learning", "Review", "Mastered"] as const
export type CardStatus = (typeof CARD_STATUSES)[number]

/**
 * 9 chế độ học tập hợp nhất (6 chế độ Từ vựng + 3 chế độ Kanji Hán Việt)
 */
export const STUDY_MODES = [
  "Flashcard",
  "Learn",
  "Test",
  "Match",
  "Write",
  "Listen",
  "KanjiFlashcard",
  "KanjiQuiz",
  "GeminiQuiz",
] as const
export type StudyMode = (typeof STUDY_MODES)[number]

/**
 * Phản hồi trạng thái máy chủ
 */
export interface HealthCheckResponse {
  status: "ok" | "error"
  timestamp: string
  uptime: number
  database: "connected" | "disconnected"
  environment: string
}
