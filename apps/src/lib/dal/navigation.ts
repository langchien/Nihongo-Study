import { cache } from "react"
import {
  EMPTY_SIDEBAR_BADGES,
  type SidebarBadgeCounts,
} from "@/lib/navigation-constants"
import { prisma } from "@/lib/prisma"

export { EMPTY_SIDEBAR_BADGES, type SidebarBadgeCounts }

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
