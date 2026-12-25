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
