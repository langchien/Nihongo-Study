"use server"

import { extractJsonSetsFromInput } from "@/lib/import-json-utils"
import { createImportedStudySet } from "@/lib/import-utils"
import { revalidateAfterImport } from "@/lib/revalidate"
import { ImportJSONSchema, type ImportJSONBody } from "@/schemas/import-export"
import type { ActionResponse } from "@/lib/action-client"

/**
 * 7. Import bộ thẻ từ cấu trúc JSON (Nihongo Study / NihoMemo)
 * Validate toàn bộ các bộ thẻ trước khi ghi DB để tránh import dở dang.
 */
export async function importJSONAction(rawInput: unknown): Promise<
  ActionResponse<{
    importedCount: number
    sets: Array<{ setId: string; setName: string; cardCount: number }>
    setId?: string
    setName?: string
    cardCount?: number
  }>
> {
  try {
    const rawSets = extractJsonSetsFromInput(rawInput)
    if (rawSets.length === 0) {
      return {
        success: false,
        error: "Không tìm thấy bộ thẻ nào trong dữ liệu JSON.",
      }
    }

    // Validate TẤT CẢ các bộ thẻ trước khi bắt đầu ghi DB
    const validatedSets: ImportJSONBody[] = []
    for (let idx = 0; idx < rawSets.length; idx++) {
      const validation = ImportJSONSchema.safeParse(rawSets[idx])
      if (!validation.success) {
        const firstIssue = validation.error.issues[0]
        const detail = firstIssue?.message || "Cấu trúc không hợp lệ."
        return {
          success: false,
          error:
            rawSets.length > 1
              ? `Bộ thẻ thứ ${idx + 1} không hợp lệ: ${detail}`
              : `Dữ liệu JSON không hợp lệ: ${detail}`,
        }
      }
      validatedSets.push(validation.data)
    }

    const importedSets: Array<{
      setId: string
      setName: string
      cardCount: number
    }> = []

    for (const set of validatedSets) {
      const res = await createImportedStudySet({
        setName: set.setName,
        description: set.description || null,
        sourceLanguage: set.sourceLanguage,
        targetLanguage: set.targetLanguage,
        folderId: set.folderId || null,
        globalTags: set.tags,
        cards: set.cards,
      })

      importedSets.push(res)
    }

    revalidateAfterImport()
    return {
      success: true,
      data: {
        importedCount: importedSets.length,
        sets: importedSets,
        setId: importedSets[0]?.setId,
        setName: importedSets[0]?.setName,
        cardCount: importedSets[0]?.cardCount,
      },
    }
  } catch (error) {
    console.error("❌ Lỗi importJSONAction:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Lỗi khi import JSON.",
    }
  }
}
