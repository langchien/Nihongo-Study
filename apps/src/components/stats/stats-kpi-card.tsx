"use client"

import * as React from "react"
import { ArrowDownRight, ArrowUpRight } from "lucide-react"
import { Badge } from "@/components/ui/badge"

interface StatsKpiGrowthBadgeProps {
  growthPercent?: number
  growthDiff?: number
}

/**
 * Nhãn hiển thị mức độ tăng trưởng (tích cực / tiêu cực)
 */
export function StatsKpiGrowthBadge({
  growthPercent,
  growthDiff,
}: StatsKpiGrowthBadgeProps) {
  const isPositive =
    growthPercent !== undefined ? growthPercent >= 0 : (growthDiff ?? 0) >= 0

  return (
    <Badge
      variant={isPositive ? "default" : "secondary"}
      className="gap-1 text-[10px] font-bold"
    >
      {isPositive ? (
        <ArrowUpRight
          data-icon="inline-start"
          className="size-3 text-emerald-400"
        />
      ) : (
        <ArrowDownRight
          data-icon="inline-start"
          className="size-3 text-rose-400"
        />
      )}
      {growthPercent !== undefined
        ? `${Math.abs(growthPercent)}%`
        : `${isPositive ? "+" : ""}${growthDiff}%`}
    </Badge>
  )
}

export interface StatsKpiCardProps {
  label: string
  value: React.ReactNode
  unit?: string
  icon?: React.ReactNode
  growthPercent?: number
  growthDiff?: number
  previousSubtext?: React.ReactNode
  valueClassName?: string
  className?: string
}

export function StatsKpiCard({
  label,
  value,
  unit,
  icon,
  growthPercent,
  growthDiff,
  previousSubtext,
  valueClassName = "text-foreground",
  className = "",
}: StatsKpiCardProps) {
  const hasGrowth = growthPercent !== undefined || growthDiff !== undefined

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-muted-foreground text-xs font-medium">
          {label}
        </span>
        {icon}
      </div>
      <div className="flex flex-wrap items-baseline gap-2">
        <span
          className={`text-2xl font-black tracking-tight ${valueClassName}`}
        >
          {value}
        </span>
        {unit && (
          <span className="text-muted-foreground text-xs font-medium">
            {unit}
          </span>
        )}
        {hasGrowth && (
          <StatsKpiGrowthBadge
            growthPercent={growthPercent}
            growthDiff={growthDiff}
          />
        )}
      </div>
      {previousSubtext && (
        <div className="text-muted-foreground text-[11px] leading-relaxed">
          {previousSubtext}
        </div>
      )}
    </div>
  )
}
