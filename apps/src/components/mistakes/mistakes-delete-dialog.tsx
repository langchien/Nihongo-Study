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
import type { MistakeTab } from "@/lib/mistakes/helpers"

export interface DeleteConfirmationTarget {
  ids: string[]
  labels: string[]
  tab: MistakeTab
}

export interface MistakesDeleteDialogProps {
  target: DeleteConfirmationTarget | null
  isPending: boolean
  onClose: () => void
  onConfirm: () => void
}

export function MistakesDeleteDialog({
  target,
  isPending,
  onClose,
  onConfirm,
}: MistakesDeleteDialogProps) {
  return (
    <AlertDialog
      open={Boolean(target)}
      onOpenChange={(open) => {
        if (!open && !isPending) {
          onClose()
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Xóa bản ghi khỏi Sổ tay lỗi sai?</AlertDialogTitle>
          <AlertDialogDescription>
            {target && target.ids.length === 1
              ? `Bạn sắp xóa bản ghi lỗi sai của "${target.labels[0]}". Thao tác này chỉ xóa thống kê lỗi sai và không làm mất chữ Hán, từ ghép hay thẻ từ vựng gốc.`
              : `Bạn sắp xóa ${target?.ids.length ?? 0} bản ghi khỏi Sổ tay lỗi sai. Thao tác này không làm mất dữ liệu chữ Hán, từ ghép hay thẻ từ vựng gốc.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Hủy</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={isPending}
            onClick={onConfirm}
          >
            {isPending && <Spinner data-icon="inline-start" />}
            Xác nhận xóa
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
