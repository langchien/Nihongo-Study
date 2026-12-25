export type VocabTargetMode = "all" | "due" | "mistakes"
export type VocabStatusFilter =
  | "All"
  | "New"
  | "Learning"
  | "Review"
  | "Mastered"

export interface ParsedStudySessionParams {
  targetMode: VocabTargetMode
  cardIds: string[]
  tagId: string | null
  status: VocabStatusFilter
  shuffle: boolean
  reverse: boolean
  setId: string | null
  scopeLabel: string | null
}

type SearchParamsLike = {
  get(name: string): string | null
}

const VALID_STATUSES = new Set<VocabStatusFilter>([
  "All",
  "New",
  "Learning",
  "Review",
  "Mastered",
])

/**
 * Đọc và chuẩn hoá các tham số lọc phiên học từ URL searchParams.
 */
export function parseStudySessionParams(
  searchParams: SearchParamsLike,
  options?: { defaultShuffle?: boolean }
): ParsedStudySessionParams {
  const rawMode = (searchParams.get("mode") || "").trim().toLowerCase()
  const targetMode: VocabTargetMode =
    rawMode === "due" ? "due" : rawMode === "mistakes" ? "mistakes" : "all"

  const rawCardIds = searchParams.get("cardIds") || ""
  const cardIds = Array.from(
    new Set(
      rawCardIds
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
    )
  )

  const tagId =
    (searchParams.get("tagId") || searchParams.get("tag") || "").trim() || null

  const rawStatus = (searchParams.get("status") || "All").trim()
  const status: VocabStatusFilter = VALID_STATUSES.has(
    rawStatus as VocabStatusFilter
  )
    ? (rawStatus as VocabStatusFilter)
    : "All"

  const shuffleRaw = searchParams.get("shuffle")
  const defaultShuffle = options?.defaultShuffle ?? false
  const shuffle =
    shuffleRaw === "true"
      ? true
      : shuffleRaw === "false"
        ? false
        : defaultShuffle

  const reverse = searchParams.get("reverse") === "true"
  const setId = (searchParams.get("setId") || "").trim() || null

  const explicitLabel = (searchParams.get("scopeLabel") || "").trim()
  let scopeLabel: string | null = explicitLabel || null
  if (!scopeLabel) {
    if (cardIds.length > 0) {
      scopeLabel = `Tập thẻ chọn lọc (${cardIds.length} thẻ)`
    } else if (targetMode === "due") {
      scopeLabel = "Thẻ đến hạn ôn tập SRS"
    } else if (targetMode === "mistakes") {
      scopeLabel = "Sổ tay lỗi sai từ vựng"
    } else if (tagId) {
      scopeLabel = "Ôn tập theo nhãn"
    }
  }

  return {
    targetMode,
    cardIds,
    tagId,
    status,
    shuffle,
    reverse,
    setId,
    scopeLabel,
  }
}

/**
 * Tạo query string giữ nguyên các tham số lọc phiên học mục tiêu.
 */
export function buildStudyQueryString(params: {
  targetMode?: VocabTargetMode
  cardIds?: readonly string[]
  tagId?: string | null
  status?: VocabStatusFilter | string
  shuffle?: boolean
  reverse?: boolean
  setId?: string | null
  scopeLabel?: string | null
}): string {
  const qs = new URLSearchParams()

  if (params.targetMode && params.targetMode !== "all") {
    qs.set("mode", params.targetMode)
  }
  if (params.cardIds && params.cardIds.length > 0) {
    qs.set("cardIds", params.cardIds.join(","))
  }
  if (params.tagId && params.tagId !== "All") {
    qs.set("tagId", params.tagId)
  }
  if (params.status && params.status !== "All") {
    qs.set("status", params.status)
  }
  if (params.shuffle) {
    qs.set("shuffle", "true")
  }
  if (params.reverse) {
    qs.set("reverse", "true")
  }
  if (params.setId) {
    qs.set("setId", params.setId)
  }
  if (params.scopeLabel) {
    qs.set("scopeLabel", params.scopeLabel)
  }

  const encoded = qs.toString()
  return encoded ? `?${encoded}` : ""
}

/**
 * Xác định đường dẫn quay lại hợp lý nhất khi thoát khỏi phiên học.
 */
export function resolveStudyExitHref(params: {
  setId?: string | null
  targetMode?: VocabTargetMode
  tagId?: string | null
}): string {
  if (params.setId) return `/sets/${params.setId}`
  if (params.targetMode === "due") return "/calendar"
  if (params.targetMode === "mistakes") return "/study/mistakes"
  if (params.tagId) return `/tags/${encodeURIComponent(params.tagId)}`
  return "/library"
}
