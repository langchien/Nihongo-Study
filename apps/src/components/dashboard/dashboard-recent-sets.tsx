"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRightIcon, BookOpenIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { DashboardRecentSet } from "@/lib/dal/dashboard"
import { RecentSetCard } from "./recent-set-card"
import { RecentSetsEmpty } from "./recent-sets-empty"

export interface DashboardRecentSetsProps {
  recentSets: DashboardRecentSet[]
  totalSets: number
}

export function DashboardRecentSets({
  recentSets,
  totalSets,
}: DashboardRecentSetsProps) {
  return (
    <section
      aria-label="Bộ thẻ Từ vựng gần đây"
      className="flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <BookOpenIcon className="text-primary size-4" />
            <h2 className="text-foreground text-base font-bold">
              Bộ thẻ Từ vựng gần đây
            </h2>
            <Badge variant="secondary" className="tabular-nums">
              {totalSets} bộ thẻ
            </Badge>
          </div>
          <p className="text-muted-foreground text-xs">
            6 bộ thẻ cập nhật mới nhất — vào nhanh chi tiết thẻ hoặc bắt đầu học
          </p>
        </div>

        <Button
          render={<Link href="/library" />}
          nativeButton={false}
          variant="ghost"
          size="sm"
        >
          <span>Vào Thư viện</span>
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      </div>

      {recentSets.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {recentSets.map((set) => (
            <RecentSetCard key={set.id} set={set} />
          ))}
        </div>
      ) : (
        <RecentSetsEmpty />
      )}
    </section>
  )
}
