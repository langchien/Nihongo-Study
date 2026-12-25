"use client"

import * as React from "react"
import Link from "next/link"
import {
  Database,
  Download,
  ExternalLink,
  Flame,
  Info,
  RotateCcw,
} from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { NormalizedAppSettings } from "@/lib/settings-defaults"
import { effectiveCurrentStreak } from "@/lib/srs/streak"
import { cn } from "@/lib/utils"
import { SettingsDataActionCard } from "./settings-data-action-card"

export interface SettingsDataTabProps {
  settings: NormalizedAppSettings
  resetting: boolean
  onResetDefaults: () => Promise<void>
}

const THEME_LABELS: Record<NormalizedAppSettings["theme"], string> = {
  light: "Sáng",
  dark: "Tối",
  system: "Theo hệ thống",
}

const FONT_SIZE_LABELS: Record<NormalizedAppSettings["fontSize"], string> = {
  sm: "Nhỏ (14px)",
  md: "Tiêu chuẩn (16px)",
  lg: "Lớn (18px)",
}

const JP_FONT_LABELS: Record<NormalizedAppSettings["japaneseFont"], string> = {
  noto: "Noto Sans JP",
  gothic: "Gothic",
  maru: "Maru",
}

export function SettingsDataTab({
  settings,
  resetting,
  onResetDefaults,
}: SettingsDataTabProps) {
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const displayCurrentStreak = effectiveCurrentStreak({
    currentStreak: settings.currentStreak,
    lastStudyDate: settings.lastStudyDate,
  })

  const handleConfirmReset = async () => {
    await onResetDefaults()
    setConfirmOpen(false)
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Tóm tắt cấu hình hiện tại */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Database className="text-primary size-5" />
            <span>Tóm tắt cấu hình cục bộ</span>
          </CardTitle>
          <CardDescription>
            Toàn bộ cấu hình hiện đang được lưu trực tiếp trong cơ sở dữ liệu
            PostgreSQL cục bộ (bảng <code>app_settings</code>).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="bg-muted/30 border-border/60 flex flex-col gap-1 rounded-xl border p-3">
              <span className="text-muted-foreground text-[11px]">
                Giao diện &amp; Chữ
              </span>
              <span className="text-foreground text-xs font-semibold">
                {THEME_LABELS[settings.theme]} ·{" "}
                {FONT_SIZE_LABELS[settings.fontSize]}
              </span>
              <span className="text-muted-foreground text-[11px]">
                Font Nhật: {JP_FONT_LABELS[settings.japaneseFont]}
              </span>
            </div>

            <div className="bg-muted/30 border-border/60 flex flex-col gap-1 rounded-xl border p-3">
              <span className="text-muted-foreground text-[11px]">
                Mục tiêu mỗi ngày
              </span>
              <span className="text-foreground text-xs font-semibold">
                {settings.dailyCardTarget} thẻ · {settings.dailyTimeTarget} phút
              </span>
              <span className="text-muted-foreground text-[11px]">
                Re-queue Khó:{" "}
                {settings.requeueHardEnabled ? "Đang bật" : "Đang tắt"}
              </span>
            </div>

            <div className="bg-muted/30 border-border/60 col-span-2 flex flex-col gap-1 rounded-xl border p-3 sm:col-span-1">
              <span className="text-muted-foreground flex items-center gap-1 text-[11px]">
                <Flame className="text-warning size-3.5" />
                <span>Chuỗi học tập &amp; Tiện ích</span>
              </span>
              <span className="text-foreground text-xs font-semibold">
                Streak {displayCurrentStreak} ngày (Kỷ lục:{" "}
                {settings.longestStreak})
              </span>
              <div className="flex flex-wrap gap-1 pt-0.5">
                <Badge variant="outline" className="text-[10px]">
                  TTS {settings.ttsRate}x
                </Badge>
                <Badge variant="outline" className="text-[10px]">
                  Phím tắt: {settings.keyboardShortcuts ? "Bật" : "Tắt"}
                </Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Sao lưu, Thống kê & Khôi phục mặc định */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            Sao lưu, Thống kê &amp; Khôi phục
          </CardTitle>
          <CardDescription>
            Quản lý nhập/xuất dữ liệu hợp nhất hoặc đặt lại tùy chọn ứng dụng về
            trạng thái mặc định ban đầu.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <SettingsDataActionCard
            title="Trung tâm Nhập / Xuất & Sao lưu hợp nhất"
            description="Nhập bài học Kanji AI, Bộ đề Gemini, CSV/Text/JSON từ vựng và tạo/khôi phục bản sao lưu đầy đủ."
            action={
              <Button
                size="sm"
                render={<Link href="/import-export" />}
                nativeButton={false}
              >
                <ExternalLink data-icon="inline-start" />
                <span>Mở Nhập / Xuất</span>
              </Button>
            }
          />

          <SettingsDataActionCard
            title="Tải nhanh báo cáo Thống kê (JSON)"
            description="Xuất nhanh toàn bộ dữ liệu thống kê học tập hằng ngày, phân bố SRS và lịch sử phiên học dưới dạng file JSON."
            action={
              <a
                href="/api/stats/export"
                download
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "gap-1.5"
                )}
              >
                <Download className="size-3.5" />
                <span>Tải thống kê JSON</span>
              </a>
            }
          />

          <SettingsDataActionCard
            title="Khôi phục cài đặt mặc định"
            description="Đặt lại chủ đề, cỡ chữ, font tiếng Nhật, mục tiêu ngày, TTS và phím tắt về mặc định. KHÔNG xóa dữ liệu học hay chuỗi Streak."
            action={
              <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
                <AlertDialogTrigger
                  render={
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={resetting}
                    />
                  }
                >
                  <RotateCcw data-icon="inline-start" />
                  <span>
                    {resetting ? "Đang khôi phục..." : "Khôi phục mặc định"}
                  </span>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Khôi phục cài đặt về mặc định?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      Các tùy chọn Giao diện, Mục tiêu ngày (20 thẻ / 15 phút),
                      TTS (1.0x), Re-queue thẻ Khó và Phím tắt sẽ trở về giá trị
                      mặc định. Toàn bộ bộ thẻ từ vựng, chữ Hán, tiến độ SRS, Sổ
                      lỗi sai và chuỗi Streak của bạn vẫn được giữ nguyên 100%.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={resetting}>
                      Hủy
                    </AlertDialogCancel>
                    <AlertDialogAction
                      variant="destructive"
                      disabled={resetting}
                      onClick={handleConfirmReset}
                    >
                      {resetting ? "Đang xử lý..." : "Xác nhận khôi phục"}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            }
          />
        </CardContent>
        <CardFooter className="text-muted-foreground gap-2 text-xs">
          <Info className="text-primary size-4 shrink-0" />
          <span>
            Khuyến nghị tạo bản sao lưu định kỳ tại Trung tâm Nhập / Xuất để bảo
            vệ toàn bộ tiến độ Kanji và Từ vựng.
          </span>
        </CardFooter>
      </Card>
    </div>
  )
}
