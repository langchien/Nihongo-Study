"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { TargetIcon } from "lucide-react"
import { toast } from "sonner"
import { updateGoalAction } from "@/actions/goals"
import { useAppSettings } from "@/components/providers/app-settings-provider"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DAILY_CARD_TARGET_MAX,
  DAILY_CARD_TARGET_MIN,
  DAILY_TIME_TARGET_MAX,
  DAILY_TIME_TARGET_MIN,
} from "@/schemas/settings"
import { GoalDialogFields } from "./goal-dialog-fields"
import { GoalDialogFooter } from "./goal-dialog-footer"

export interface DashboardGoalDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialCardTarget: number
  initialTimeTarget: number
}

export function DashboardGoalDialog({
  open,
  onOpenChange,
  initialCardTarget,
  initialTimeTarget,
}: DashboardGoalDialogProps) {
  const router = useRouter()
  const { updateLocalSettings } = useAppSettings()
  const [cardTarget, setCardTarget] = React.useState(initialCardTarget)
  const [timeTarget, setTimeTarget] = React.useState(initialTimeTarget)
  const [isPending, startTransition] = React.useTransition()

  React.useEffect(() => {
    if (open) {
      setCardTarget(initialCardTarget)
      setTimeTarget(initialTimeTarget)
    }
  }, [open, initialCardTarget, initialTimeTarget])

  const handleSave = () => {
    const parsedCard = Math.round(Number(cardTarget))
    const parsedTime = Math.round(Number(timeTarget))

    if (
      !Number.isFinite(parsedCard) ||
      parsedCard < DAILY_CARD_TARGET_MIN ||
      parsedCard > DAILY_CARD_TARGET_MAX
    ) {
      toast.error(
        `Mục tiêu số thẻ phải từ ${DAILY_CARD_TARGET_MIN} đến ${DAILY_CARD_TARGET_MAX} thẻ/ngày.`
      )
      return
    }

    if (
      !Number.isFinite(parsedTime) ||
      parsedTime < DAILY_TIME_TARGET_MIN ||
      parsedTime > DAILY_TIME_TARGET_MAX
    ) {
      toast.error(
        `Mục tiêu thời gian phải từ ${DAILY_TIME_TARGET_MIN} đến ${DAILY_TIME_TARGET_MAX} phút/ngày.`
      )
      return
    }

    startTransition(async () => {
      try {
        const res = await updateGoalAction({
          dailyCardTarget: parsedCard,
          dailyTimeTarget: parsedTime,
        })

        if (!res.success) {
          toast.error(res.error || "Không thể cập nhật mục tiêu ngày.")
          return
        }

        updateLocalSettings({
          dailyCardTarget: res.data.dailyCardTarget,
          dailyTimeTarget: res.data.dailyTimeTarget,
        })
        toast.success("Đã cập nhật mục tiêu học tập hàng ngày!")
        onOpenChange(false)
        router.refresh()
      } catch (err) {
        console.error("[dashboard] Lỗi cập nhật mục tiêu ngày:", err)
        toast.error("Có lỗi xảy ra khi lưu mục tiêu ngày.")
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <TargetIcon className="text-primary size-5" />
            <span>Mục tiêu học tập hàng ngày</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            Thiết lập số thẻ (Từ vựng + Kanji) và thời lượng học mỗi ngày. Cấu
            hình được đồng bộ trực tiếp vào Cài đặt hệ thống.
          </DialogDescription>
        </DialogHeader>

        <GoalDialogFields
          cardTarget={cardTarget}
          onCardTargetChange={setCardTarget}
          timeTarget={timeTarget}
          onTimeTargetChange={setTimeTarget}
        />

        <GoalDialogFooter
          onCancel={() => onOpenChange(false)}
          onSave={handleSave}
          isPending={isPending}
        />
      </DialogContent>
    </Dialog>
  )
}
