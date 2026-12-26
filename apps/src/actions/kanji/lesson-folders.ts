"use server"

import {
  actionFailure,
  type ActionResult,
  zodFailure,
} from "@/lib/action-result"
import {
  autoGroupLessonsByJlptInDb,
  type AutoGroupJlptGroupSummary,
  type AutoGroupLessonsByJlptResult,
} from "@/lib/kanji/lesson-folders/auto-group"
import {
  batchMoveLessonsToFolderInDb,
  createLessonFolderInDb,
  deleteLessonFolderInDb,
  isUniqueConstraintError,
  moveLessonFolderInDb,
  moveLessonToFolderInDb,
  renameLessonFolderInDb,
  reorderLessonFolderInDb,
  type DeleteLessonFolderResult,
  type RenamedFolderSummary,
} from "@/lib/kanji/lesson-folders/mutations"
import {
  type BatchMoveLessonsInput,
  batchMoveLessonsSchema,
  type CreateLessonFolderInput,
  createLessonFolderSchema,
  type DeleteLessonFolderInput,
  deleteLessonFolderSchema,
  type MoveLessonFolderInput,
  moveLessonFolderSchema,
  type MoveLessonToFolderInput,
  moveLessonToFolderSchema,
  type RenameLessonFolderInput,
  renameLessonFolderSchema,
  type ReorderLessonFolderInput,
  reorderLessonFolderSchema,
} from "@/lib/kanji/lesson-folders/schema"
import type { LessonFolderRecord } from "@/lib/kanji/lesson-folders/tree"
import { revalidateAfterLearnMutation } from "@/lib/revalidate"

export type {
  AutoGroupJlptGroupSummary,
  AutoGroupLessonsByJlptResult,
  DeleteLessonFolderResult,
  RenamedFolderSummary,
}

export async function createLessonFolderAction(
  input: CreateLessonFolderInput
): Promise<ActionResult<LessonFolderRecord>> {
  const parsed = createLessonFolderSchema.safeParse(input)
  if (!parsed.success) return zodFailure(parsed.error)

  const { name, parentId } = parsed.data
  try {
    const result = await createLessonFolderInDb(name, parentId)
    if (result.ok) revalidateAfterLearnMutation()
    return result
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return actionFailure(`Thư mục "${name}" đã tồn tại ở cùng cấp.`)
    }
    return actionFailure("Không thể tạo thư mục bài học.")
  }
}

export async function renameLessonFolderAction(
  input: RenameLessonFolderInput
): Promise<ActionResult<LessonFolderRecord>> {
  const parsed = renameLessonFolderSchema.safeParse(input)
  if (!parsed.success) return zodFailure(parsed.error)

  const { folderId, name } = parsed.data
  try {
    const result = await renameLessonFolderInDb(folderId, name)
    if (result.ok) revalidateAfterLearnMutation()
    return result
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return actionFailure(`Thư mục "${name}" đã tồn tại ở cùng cấp.`)
    }
    return actionFailure("Không thể đổi tên thư mục bài học.")
  }
}

export async function moveLessonFolderAction(
  input: MoveLessonFolderInput
): Promise<ActionResult<LessonFolderRecord>> {
  const parsed = moveLessonFolderSchema.safeParse(input)
  if (!parsed.success) return zodFailure(parsed.error)

  const { folderId, targetParentId } = parsed.data
  try {
    const result = await moveLessonFolderInDb(folderId, targetParentId)
    if (result.ok) revalidateAfterLearnMutation()
    return result
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return actionFailure("Thư mục đích đã có thư mục trùng tên.")
    }
    return actionFailure("Không thể di chuyển thư mục bài học.")
  }
}

export async function reorderLessonFolderAction(
  input: ReorderLessonFolderInput
): Promise<ActionResult<{ reordered: boolean }>> {
  const parsed = reorderLessonFolderSchema.safeParse(input)
  if (!parsed.success) return zodFailure(parsed.error)

  const { folderId, direction } = parsed.data
  try {
    const result = await reorderLessonFolderInDb(folderId, direction)
    if (result.ok && result.data.reordered) revalidateAfterLearnMutation()
    return result
  } catch {
    return actionFailure("Không thể sắp xếp lại thứ tự thư mục.")
  }
}

export async function deleteLessonFolderAction(
  input: DeleteLessonFolderInput
): Promise<ActionResult<DeleteLessonFolderResult>> {
  const parsed = deleteLessonFolderSchema.safeParse(input)
  if (!parsed.success) return zodFailure(parsed.error)

  try {
    const result = await deleteLessonFolderInDb(parsed.data.folderId)
    if (result.ok) revalidateAfterLearnMutation()
    return result
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return actionFailure(
        "Xung đột tên thư mục khi đẩy thư mục con lên cấp trên."
      )
    }
    return actionFailure("Không thể xóa thư mục bài học.")
  }
}

export async function moveLessonToFolderAction(
  input: MoveLessonToFolderInput
): Promise<ActionResult<{ lessonId: string; folderId: string | null }>> {
  const parsed = moveLessonToFolderSchema.safeParse(input)
  if (!parsed.success) return zodFailure(parsed.error)

  try {
    const result = await moveLessonToFolderInDb(
      parsed.data.lessonId,
      parsed.data.folderId
    )
    if (result.ok) revalidateAfterLearnMutation()
    return result
  } catch {
    return actionFailure("Không thể di chuyển bài học vào thư mục.")
  }
}

export async function batchMoveLessonsToFolderAction(
  input: BatchMoveLessonsInput
): Promise<ActionResult<{ movedCount: number; folderId: string | null }>> {
  const parsed = batchMoveLessonsSchema.safeParse(input)
  if (!parsed.success) return zodFailure(parsed.error)

  try {
    const result = await batchMoveLessonsToFolderInDb(
      parsed.data.lessonIds,
      parsed.data.folderId
    )
    if (result.ok) revalidateAfterLearnMutation()
    return result
  } catch {
    return actionFailure("Không thể di chuyển hàng loạt bài học.")
  }
}

export async function autoGroupLessonsByJlptAction(): Promise<
  ActionResult<AutoGroupLessonsByJlptResult>
> {
  try {
    const result = await autoGroupLessonsByJlptInDb()
    if (
      result.ok &&
      (result.data.createdFoldersCount > 0 || result.data.movedLessonsCount > 0)
    ) {
      revalidateAfterLearnMutation()
    }
    return result
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return actionFailure("Xung đột tên thư mục JLPT khi tự động gom nhóm.")
    }
    return actionFailure("Không thể tự động gom bài học theo cấp JLPT.")
  }
}
