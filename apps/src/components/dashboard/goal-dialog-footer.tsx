"use client"

import * as React from "react"
import { CheckCircle2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"

export interface GoalDialogFooterProps {
  onCancel: () => void
  onSave: () => void
  isPending?: boolean
}

export function GoalDialogFooter({
  onCancel,
  onSave,
  isPending = false,
}: GoalDialogFooterProps) {
  return (
    <DialogFooter className="gap-2 sm:gap-2">
      <Button
        type="button"
        variant="outline"
        onClick={onCancel}
        className="rounded-xl text-xs"
        disabled={isPending}
      >
        Huỷ
      </Button>
      <Button
        type="button"
        onClick={onSave}
        disabled={isPending}
        className="rounded-xl text-xs"
      >
        {isPending ? (
          <Spinner data-icon="inline-start" />
        ) : (
          <CheckCircle2Icon data-icon="inline-start" />
        )}
        <span>{isPending ? "Đang lưu..." : "Lưu mục tiêu"}</span>
      </Button>
    </DialogFooter>
  )
}
