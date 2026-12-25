"use server"

import { previewText, parseTextContent } from "@/lib/parsers/text"
import { createImportedStudySet } from "@/lib/import-utils"
import { revalidateAfterImport } from "@/lib/revalidate"
import { ImportTextSchema } from "@/schemas/import-export"
import type { ActionResponse } from "@/lib/action-client"

/**
 * 3. Xem trước văn bản phân cách
 */
export async function previewTextAction(params: {
  content: string
  termSeparator?: string
  cardSeparator?: string
}) {
  try {
    const { content, termSeparator, cardSeparator } = params
    if (!content || !content.trim()) {
      return { success: false, error: "Nội dung văn bản không được để trống." }
    }

    const preview = previewText(content, { termSeparator, cardSeparator })
    return { success: true, data: preview }
  } catch (error) {
    console.error("❌ Lỗi previewTextAction:", error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Lỗi khi phân tích văn bản xem trước.",
    }
  }
}

/**
 * 4. Import bộ thẻ từ văn bản
 */
export async function importTextAction(
  payload: unknown
): Promise<
  ActionResponse<{ setId: string; setName: string; cardCount: number }>
> {
  try {
    const validation = ImportTextSchema.safeParse(payload)
    if (!validation.success) {
      const firstIssue = validation.error.issues[0]
      return {
        success: false,
        error: firstIssue?.message || "Dữ liệu văn bản không hợp lệ.",
      }
    }

    const {
      setName,
      description,
      folderId,
      content,
      termDefSeparator,
      cardSeparator,
      tags,
    } = validation.data

    const cards = parseTextContent(content, {
      termSeparator: termDefSeparator,
      cardSeparator,
    })

    if (cards.length === 0) {
      return {
        success: false,
        error: "Không tìm thấy thẻ hợp lệ nào trong văn bản nhập vào.",
      }
    }

    const result = await createImportedStudySet({
      setName,
      description: description || null,
      folderId: folderId || null,
      globalTags: tags,
      cards,
    })

    revalidateAfterImport()
    return {
      success: true,
      data: {
        setId: result.setId,
        setName: result.setName,
        cardCount: result.cardCount,
      },
    }
  } catch (error) {
    console.error("❌ Lỗi importTextAction:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Lỗi khi import văn bản.",
    }
  }
}
