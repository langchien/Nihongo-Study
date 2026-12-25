import { cache } from "react"
import { prisma } from "@/lib/prisma"

export interface SidebarBadgeCounts {
  srsDueCount: number
  vocabDueCount: number
  kanjiDueCount: number
  activeMistakeCount: number
}

export const EMPTY_SIDEBAR_BADGES: SidebarBadgeCounts = {
  srsDueCount: 0,
  vocabDueCount: 0,
  kanjiDueCount: 0,
  activeMistakeCount: 0,
}

/**
 * Đếm số lượng mục đến hạn SRS (tách Từ vựng & Kanji) và lỗi sai đang ACTIVE
 * để hiển thị badge trên AppSidebar. Memoize theo request RSC và fallback an toàn.
 */
export const getSidebarBadgeCounts = cache(
  async (): Promise<SidebarBadgeCounts> => {
    try {
      const now = new Date()

      const [vocabDueCount, kanjiDueCount, activeMistakeCount] =
        await Promise.all([
          prisma.srsProgress.count({
            where: {
              itemType: "CARD",
              dueAt: { lte: now },
            },
          }),
          prisma.srsProgress.count({
            where: {
              itemType: { in: ["KANJI", "COMPOUND"] },
              dueAt: { lte: now },
            },
          }),
          prisma.mistakeBank.count({
            where: { status: "ACTIVE" },
          }),
        ])

      return {
        srsDueCount: vocabDueCount + kanjiDueCount,
        vocabDueCount,
        kanjiDueCount,
        activeMistakeCount,
      }
    } catch (error) {
      console.error("[navigation] Không tải được badge Sidebar:", error)
      return EMPTY_SIDEBAR_BADGES
    }
  }
)
