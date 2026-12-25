"use client"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Spinner } from "@/components/ui/spinner"
import type { LearnLessonGroup } from "@/lib/kanji/learn/types"
import type { LessonFolderNode } from "@/lib/kanji/lesson-folders/tree"

export interface LessonFolderDeleteDialogProps {
  target: LessonFolderNode<LearnLessonGroup> | null
  isBusy: boolean
  onCancel: () => void
  onConfirm: () => void
}

export function LessonFolderDeleteDialog({
  target,
  isBusy,
  onCancel,
  onConfirm,
}: LessonFolderDeleteDialogProps) {
  return (
    <AlertDialog
      open={Boolean(target)}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isBusy) onCancel()
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Xóa thư mục &ldquo;{target?.name}&rdquo;?
          </AlertDialogTitle>
          <AlertDialogDescription>
            {target && (
              <>
                {target.children.length} thư mục con trực tiếp và{" "}
                {target.directLessons.length} bài học trực tiếp sẽ được chuyển
                lên{" "}
                {target.parentId ? "thư mục cha" : "cấp gốc (Chưa phân loại)"}.
                Không có bài học hay chữ Hán nào bị xóa.
              </>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isBusy}>Hủy</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={isBusy}
            onClick={onConfirm}
          >
            {isBusy && <Spinner data-icon="inline-start" />}
            Xóa thư mục
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
