import { actionSuccess, type ActionResult } from "@/lib/action-result"
import { prisma } from "@/lib/prisma"
import { folderSelect, getNextOrderIndex, normalizeNameKey } from "./mutations"

const JLPT_AUTO_GROUP_ORDER = ["N5", "N4", "N3", "N2", "N1"] as const

export interface AutoGroupJlptGroupSummary {
  level: string
  folderId: string
  movedCount: number
}

export interface AutoGroupLessonsByJlptResult {
  createdFoldersCount: number
  movedLessonsCount: number
  groups: AutoGroupJlptGroupSummary[]
}

export async function autoGroupLessonsByJlptInDb(): Promise<
  ActionResult<AutoGroupLessonsByJlptResult>
> {
  return prisma.$transaction<ActionResult<AutoGroupLessonsByJlptResult>>(
    async (tx) => {
      const ungroupedLessons = await tx.lesson.findMany({
        where: {
          folderId: null,
          jlptLevel: { not: null },
        },
        select: {
          id: true,
          jlptLevel: true,
        },
      })

      const lessonsByLevel = new Map<string, string[]>()
      for (const lesson of ungroupedLessons) {
        const normalized = lesson.jlptLevel?.trim().toUpperCase()
        if (!normalized) continue
        if (
          !JLPT_AUTO_GROUP_ORDER.includes(
            normalized as (typeof JLPT_AUTO_GROUP_ORDER)[number]
          )
        ) {
          continue
        }
        const list = lessonsByLevel.get(normalized)
        if (list) {
          list.push(lesson.id)
        } else {
          lessonsByLevel.set(normalized, [lesson.id])
        }
      }

      if (lessonsByLevel.size === 0) {
        return actionSuccess({
          createdFoldersCount: 0,
          movedLessonsCount: 0,
          groups: [],
        })
      }

      const rootFolders = await tx.lessonFolder.findMany({
        where: { parentId: null },
        select: folderSelect,
      })
      const rootByKey = new Map(
        rootFolders.map((folder) => [normalizeNameKey(folder.name), folder])
      )
      let nextOrderIndex = getNextOrderIndex(rootFolders)

      let createdFoldersCount = 0
      let movedLessonsCount = 0
      const groups: AutoGroupJlptGroupSummary[] = []

      for (const level of JLPT_AUTO_GROUP_ORDER) {
        const lessonIds = lessonsByLevel.get(level)
        if (!lessonIds || lessonIds.length === 0) continue

        const key = normalizeNameKey(level)
        let targetFolder = rootByKey.get(key)
        if (!targetFolder) {
          targetFolder = await tx.lessonFolder.create({
            data: {
              name: level,
              parentId: null,
              orderIndex: nextOrderIndex,
            },
            select: folderSelect,
          })
          nextOrderIndex += 1
          createdFoldersCount += 1
          rootByKey.set(key, targetFolder)
        }

        const updated = await tx.lesson.updateMany({
          where: { id: { in: lessonIds } },
          data: { folderId: targetFolder.id },
        })

        movedLessonsCount += updated.count
        groups.push({
          level,
          folderId: targetFolder.id,
          movedCount: updated.count,
        })
      }

      return actionSuccess({
        createdFoldersCount,
        movedLessonsCount,
        groups,
      })
    }
  )
}
