import {
  actionFailure,
  actionSuccess,
  type ActionResult,
} from "@/lib/action-result"
import {
  canMoveFolder,
  getFolderDepth,
  type LessonFolderRecord,
  MAX_LESSON_FOLDER_DEPTH,
  resolveUniqueSiblingName,
} from "@/lib/kanji/lesson-folders/tree"
import { prisma } from "@/lib/prisma"

export const folderSelect = {
  id: true,
  name: true,
  parentId: true,
  orderIndex: true,
} as const

export interface RenamedFolderSummary {
  id: string
  oldName: string
  newName: string
}

export interface DeleteLessonFolderResult {
  promotedFoldersCount: number
  promotedLessonsCount: number
  renamedFolders: RenamedFolderSummary[]
}

export function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  )
}

export function normalizeNameKey(name: string): string {
  return name.trim().toLowerCase()
}

export function hasSiblingNameConflict(
  siblings: readonly { id: string; name: string }[],
  candidateName: string,
  excludeId?: string
): boolean {
  const key = normalizeNameKey(candidateName)
  return siblings.some(
    (sibling) =>
      sibling.id !== excludeId && normalizeNameKey(sibling.name) === key
  )
}

export function getNextOrderIndex(
  siblings: readonly { orderIndex: number }[]
): number {
  let maxOrder = -1
  for (const sibling of siblings) {
    if (sibling.orderIndex > maxOrder) {
      maxOrder = sibling.orderIndex
    }
  }
  return maxOrder + 1
}

export async function createLessonFolderInDb(
  name: string,
  parentId: string | null
): Promise<ActionResult<LessonFolderRecord>> {
  return prisma.$transaction<ActionResult<LessonFolderRecord>>(async (tx) => {
    const allFolders = await tx.lessonFolder.findMany({
      select: folderSelect,
    })
    const recordById = new Map(allFolders.map((folder) => [folder.id, folder]))

    if (parentId !== null) {
      if (!recordById.has(parentId)) {
        return actionFailure("Không tìm thấy thư mục cha.")
      }
      const parentDepth = getFolderDepth(parentId, recordById)
      if (parentDepth >= MAX_LESSON_FOLDER_DEPTH) {
        return actionFailure(
          `Cây thư mục vượt quá độ sâu tối đa (${MAX_LESSON_FOLDER_DEPTH} cấp).`
        )
      }
    }

    const siblings = allFolders.filter((folder) => folder.parentId === parentId)
    if (hasSiblingNameConflict(siblings, name)) {
      return actionFailure(`Thư mục "${name}" đã tồn tại ở cùng cấp.`)
    }

    const created = await tx.lessonFolder.create({
      data: {
        name,
        parentId,
        orderIndex: getNextOrderIndex(siblings),
      },
      select: folderSelect,
    })

    return actionSuccess(created)
  })
}

export async function renameLessonFolderInDb(
  folderId: string,
  name: string
): Promise<ActionResult<LessonFolderRecord>> {
  return prisma.$transaction<ActionResult<LessonFolderRecord>>(async (tx) => {
    const folder = await tx.lessonFolder.findUnique({
      where: { id: folderId },
      select: folderSelect,
    })
    if (!folder) {
      return actionFailure("Không tìm thấy thư mục cần đổi tên.")
    }

    const siblings = await tx.lessonFolder.findMany({
      where: { parentId: folder.parentId },
      select: folderSelect,
    })
    if (hasSiblingNameConflict(siblings, name, folder.id)) {
      return actionFailure(`Thư mục "${name}" đã tồn tại ở cùng cấp.`)
    }

    const updated = await tx.lessonFolder.update({
      where: { id: folder.id },
      data: { name },
      select: folderSelect,
    })

    return actionSuccess(updated)
  })
}

export async function moveLessonFolderInDb(
  folderId: string,
  targetParentId: string | null
): Promise<ActionResult<LessonFolderRecord>> {
  return prisma.$transaction<ActionResult<LessonFolderRecord>>(async (tx) => {
    const allFolders = await tx.lessonFolder.findMany({
      select: folderSelect,
    })
    const folder = allFolders.find((item) => item.id === folderId)
    if (!folder) {
      return actionFailure("Không tìm thấy thư mục cần di chuyển.")
    }

    if (folder.parentId === targetParentId) {
      return actionSuccess(folder)
    }

    const check = canMoveFolder(folderId, targetParentId, allFolders)
    if (!check.allowed) {
      return actionFailure(
        check.reason ?? "Không thể di chuyển thư mục tới vị trí đã chọn."
      )
    }

    const targetSiblings = allFolders.filter(
      (item) => item.parentId === targetParentId && item.id !== folder.id
    )
    if (hasSiblingNameConflict(targetSiblings, folder.name)) {
      return actionFailure(
        `Thư mục đích đã có thư mục trùng tên "${folder.name}".`
      )
    }

    const updated = await tx.lessonFolder.update({
      where: { id: folder.id },
      data: {
        parentId: targetParentId,
        orderIndex: getNextOrderIndex(targetSiblings),
      },
      select: folderSelect,
    })

    return actionSuccess(updated)
  })
}

export async function reorderLessonFolderInDb(
  folderId: string,
  direction: "up" | "down"
): Promise<ActionResult<{ reordered: boolean }>> {
  return prisma.$transaction<ActionResult<{ reordered: boolean }>>(
    async (tx) => {
      const folder = await tx.lessonFolder.findUnique({
        where: { id: folderId },
        select: folderSelect,
      })
      if (!folder) {
        return actionFailure("Không tìm thấy thư mục cần sắp xếp.")
      }

      const siblings = await tx.lessonFolder.findMany({
        where: { parentId: folder.parentId },
        orderBy: [{ orderIndex: "asc" }, { name: "asc" }],
        select: folderSelect,
      })

      const currentIndex = siblings.findIndex((item) => item.id === folder.id)
      if (currentIndex === -1) {
        return actionFailure("Không tìm thấy thư mục trong danh sách cùng cấp.")
      }

      const targetIndex =
        direction === "up" ? currentIndex - 1 : currentIndex + 1
      if (targetIndex < 0 || targetIndex >= siblings.length) {
        return actionSuccess({ reordered: false })
      }

      const ordered = [...siblings]
      const current = ordered[currentIndex]
      const swap = ordered[targetIndex]
      if (!current || !swap) {
        return actionSuccess({ reordered: false })
      }
      ordered[currentIndex] = swap
      ordered[targetIndex] = current

      for (let i = 0; i < ordered.length; i += 1) {
        const item = ordered[i]
        if (item && item.orderIndex !== i) {
          await tx.lessonFolder.update({
            where: { id: item.id },
            data: { orderIndex: i },
          })
        }
      }

      return actionSuccess({ reordered: true })
    }
  )
}

export async function deleteLessonFolderInDb(
  folderId: string
): Promise<ActionResult<DeleteLessonFolderResult>> {
  return prisma.$transaction<ActionResult<DeleteLessonFolderResult>>(
    async (tx) => {
      const folder = await tx.lessonFolder.findUnique({
        where: { id: folderId },
        select: folderSelect,
      })
      if (!folder) {
        return actionFailure("Không tìm thấy thư mục cần xóa.")
      }

      const [children, existingSiblings, directLessonUpdate] =
        await Promise.all([
          tx.lessonFolder.findMany({
            where: { parentId: folder.id },
            orderBy: [{ orderIndex: "asc" }, { name: "asc" }],
            select: folderSelect,
          }),
          tx.lessonFolder.findMany({
            where: { parentId: folder.parentId, id: { not: folder.id } },
            select: folderSelect,
          }),
          tx.lesson.updateMany({
            where: { folderId: folder.id },
            data: { folderId: folder.parentId },
          }),
        ])

      const takenNames = existingSiblings.map((sibling) => sibling.name)
      let nextOrderIndex = getNextOrderIndex(existingSiblings)
      const renamedFolders: RenamedFolderSummary[] = []

      for (const child of children) {
        const resolvedName = resolveUniqueSiblingName(child.name, takenNames)
        takenNames.push(resolvedName)

        if (resolvedName !== child.name) {
          renamedFolders.push({
            id: child.id,
            oldName: child.name,
            newName: resolvedName,
          })
        }

        await tx.lessonFolder.update({
          where: { id: child.id },
          data: {
            parentId: folder.parentId,
            name: resolvedName,
            orderIndex: nextOrderIndex,
          },
        })
        nextOrderIndex += 1
      }

      await tx.lessonFolder.delete({
        where: { id: folder.id },
      })

      return actionSuccess({
        promotedFoldersCount: children.length,
        promotedLessonsCount: directLessonUpdate.count,
        renamedFolders,
      })
    }
  )
}

export async function moveLessonToFolderInDb(
  lessonId: string,
  folderId: string | null
): Promise<ActionResult<{ lessonId: string; folderId: string | null }>> {
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    select: { id: true },
  })
  if (!lesson) {
    return actionFailure("Không tìm thấy bài học cần di chuyển.")
  }

  if (folderId !== null) {
    const folder = await prisma.lessonFolder.findUnique({
      where: { id: folderId },
      select: { id: true },
    })
    if (!folder) {
      return actionFailure("Không tìm thấy thư mục đích.")
    }
  }

  const updated = await prisma.lesson.update({
    where: { id: lesson.id },
    data: { folderId },
    select: { id: true, folderId: true },
  })

  return actionSuccess({
    lessonId: updated.id,
    folderId: updated.folderId,
  })
}

export async function batchMoveLessonsToFolderInDb(
  lessonIds: readonly string[],
  folderId: string | null
): Promise<ActionResult<{ movedCount: number; folderId: string | null }>> {
  const uniqueLessonIds = Array.from(new Set(lessonIds))

  if (folderId !== null) {
    const folder = await prisma.lessonFolder.findUnique({
      where: { id: folderId },
      select: { id: true },
    })
    if (!folder) {
      return actionFailure("Không tìm thấy thư mục đích.")
    }
  }

  const result = await prisma.lesson.updateMany({
    where: { id: { in: uniqueLessonIds } },
    data: { folderId },
  })

  if (result.count === 0) {
    return actionFailure("Không tìm thấy bài học phù hợp để di chuyển.")
  }

  return actionSuccess({
    movedCount: result.count,
    folderId,
  })
}
