"use client"

import * as React from "react"
import { Download, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"

export interface StatsExportMenuProps {
  onExport: () => void
  disabled?: boolean
  isExporting?: boolean
}

/**
 * Nút kích hoạt xuất báo cáo dữ liệu thống kê hợp nhất định dạng JSON
 */
export function StatsExportMenu({
  onExport,
  disabled,
  isExporting,
}: StatsExportMenuProps) {
  return (
    <Button
      onClick={onExport}
      disabled={disabled || isExporting}
      variant="outline"
      size="sm"
      className="self-start rounded-xl text-xs shadow-2xs sm:self-auto"
    >
      {isExporting ? (
        <Loader2 data-icon="inline-start" className="size-4 animate-spin" />
      ) : (
        <Download data-icon="inline-start" className="size-4" />
      )}
      <span>{isExporting ? "Đang xuất..." : "Xuất báo cáo JSON"}</span>
    </Button>
  )
}
