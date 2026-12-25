import { revalidatePath } from "next/cache"
import type { LearningItemType } from "@/generated/prisma/client"

function revalidateAll(paths: readonly string[]) {
  for (const path of new Set(paths)) {
    revalidatePath(path)
  }
}

/** Revalidate toàn bộ các màn hình sau khi Import dữ liệu hoặc khôi phục Backup. */
export function revalidateAfterImport() {
  revalidateAll([
    "/",
    "/dashboard",
    "/library",
    "/tags",
    "/kanji",
    "/kanji/print",
    "/kanji/flashcards",
    "/kanji/quiz",
    "/mistakes",
    "/study/mistakes",
    "/calendar",
    "/stats",
    "/import-export",
  ])
}

/** Revalidate sau khi chỉnh sửa dữ liệu học Kanji (đánh dấu đã học, sửa inline, cây thư mục bài học). */
export function revalidateAfterLearnMutation() {
  revalidateAll([
    "/",
    "/dashboard",
    "/kanji",
    "/kanji/print",
    "/kanji/flashcards",
    "/kanji/quiz",
    "/mistakes",
    "/calendar",
    "/stats",
  ])
}

/** Revalidate sau khi cập nhật Sổ tay lỗi sai (Kanji, Từ ghép hoặc Từ vựng). */
export function revalidateAfterMistakeMutation() {
  revalidateAll([
    "/",
    "/dashboard",
    "/mistakes",
    "/study/mistakes",
    "/kanji/quiz",
    "/kanji/flashcards",
    "/calendar",
    "/library",
  ])
}

/** Revalidate sau khi chấm điểm / hoàn tác SRS (áp dụng chung cho CARD, KANJI, COMPOUND). */
export function revalidateAfterSrsMutation(options?: {
  itemType?: LearningItemType
  recordedMistake?: boolean
  studySetId?: string | null
}) {
  const paths = ["/", "/dashboard", "/calendar", "/stats"]

  if (options?.itemType === "CARD") {
    paths.push("/library")
    if (options.studySetId) {
      paths.push(`/sets/${options.studySetId}`)
    }
  } else if (
    options?.itemType === "KANJI" ||
    options?.itemType === "COMPOUND"
  ) {
    paths.push("/kanji", "/kanji/flashcards")
  } else {
    paths.push("/library", "/kanji/flashcards")
  }

  if (options?.recordedMistake) {
    paths.push("/mistakes", "/study/mistakes", "/kanji/quiz")
  }

  revalidateAll(paths)
}

/** Alias tương thích với các module chuyển giao từ learn-kanji. */
export function revalidateAfterFlashcardMutation(options?: {
  recordedMistake?: boolean
}) {
  revalidateAfterSrsMutation({
    itemType: "KANJI",
    recordedMistake: options?.recordedMistake,
  })
}

/** Revalidate sau khi CRUD Bộ thẻ, Thẻ từ vựng, Thư mục hoặc Nhãn. */
export function revalidateAfterVocabMutation(options?: {
  studySetId?: string | null
  tagId?: string | null
}) {
  const paths = ["/", "/dashboard", "/library", "/tags", "/calendar", "/stats"]

  if (options?.studySetId) {
    paths.push(`/sets/${options.studySetId}`)
  }
  if (options?.tagId) {
    paths.push(`/tags/${options.tagId}`)
  }

  revalidateAll(paths)
}

/** Revalidate sau khi cập nhật cài đặt toàn cục (theme, font, mục tiêu ngày, TTS, phím tắt). */
export function revalidateAfterSettingsMutation() {
  revalidatePath("/", "layout")
  revalidateAll(["/", "/dashboard", "/settings", "/calendar", "/stats"])
}
