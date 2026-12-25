"use client"

import * as React from "react"
import { cn } from "cn"

export interface DashboardKpiCardProps {
  title: string
  icon: React.ReactNode
  iconClassName?: string
  value: React.ReactNode
  subValue?: React.ReactNode
  badge?: React.ReactNode
  children?: React.ReactNode
  footer?: React.ReactNode
  className?: string
}

export function DashboardKpiCard({
  title,
  icon,
  iconClassName,
  value,
  subValue,
  badge,
  children,
  footer,
  className,
}: DashboardKpiCardProps) {
  return (
    <div
      className={cn(
        "border-border bg-card flex flex-col justify-between gap-3 rounded-2xl border p-5 shadow-2xs transition-colors",
        className
      )}
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground text-xs font-medium">
            {title}
          </span>
          <div
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-xl [&>svg]:size-4",
              iconClassName
            )}
          >
            {icon}
          </div>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-1.5">
            {typeof value === "string" || typeof value === "number" ? (
              <span className="text-foreground text-2xl font-bold tracking-tight tabular-nums">
                {value}
              </span>
            ) : (
              value
            )}
            {subValue ? (
              <span className="text-muted-foreground text-xs font-medium tabular-nums">
                {subValue}
              </span>
            ) : null}
          </div>
          {badge}
        </div>

        {children}
      </div>

      {footer ? (
        <div className="border-border/60 flex flex-wrap items-center gap-1.5 border-t pt-3">
          {footer}
        </div>
      ) : null}
    </div>
  )
}
