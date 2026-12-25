"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRightIcon, HistoryIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { DashboardRecentSession } from "@/lib/dal/dashboard"
import { RecentSessionCard } from "./recent-session-card"
import { RecentSessionsEmpty } from "./recent-sessions-empty"

export interface DashboardRecentSessionsProps {
  sessions: DashboardRecentSession[]
}

export function DashboardRecentSessions({
  sessions,
}: DashboardRecentSessionsProps) {
  return (
    <section aria-label="Phiên học gần nhất" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <HistoryIcon className="text-primary size-4" />
            <h2 className="text-foreground text-base font-bold">
              5 Phiên học gần nhất
            </h2>
          </div>
          <p className="text-muted-foreground text-xs">
            Nhật ký luyện tập hợp nhất cả 2 mảng Từ vựng &amp; Kanji Hán Việt
          </p>
        </div>

        <Button
          render={<Link href="/stats" />}
          nativeButton={false}
          variant="ghost"
          size="sm"
        >
          <span>Toàn bộ lịch sử</span>
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      </div>

      {sessions.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {sessions.map((session) => (
            <RecentSessionCard key={session.id} session={session} />
          ))}
        </div>
      ) : (
        <RecentSessionsEmpty />
      )}
    </section>
  )
}
