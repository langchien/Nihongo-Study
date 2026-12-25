"use client"

import * as React from "react"
import Link from "next/link"
import { BookOpenIcon, FolderIcon, PlayIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import type { DashboardRecentSet } from "@/lib/dal/dashboard"

export interface RecentSetCardProps {
  set: DashboardRecentSet
}

export function RecentSetCard({ set }: RecentSetCardProps) {
  return (
    <div className="border-border bg-card hover:border-primary/40 flex flex-col justify-between gap-4 rounded-2xl border p-5 shadow-2xs transition-colors">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {set.folder ? (
            <Badge
              variant="secondary"
              className="bg-info-subtle text-info-foreground border-transparent text-[11px]"
            >
              <FolderIcon data-icon="inline-start" />
              <span className="max-w-36 truncate">{set.folder.name}</span>
            </Badge>
          ) : null}
          {set.jlptLevels.map((level) => (
            <Badge key={level} variant="outline" className="text-[10px]">
              {level}
            </Badge>
          ))}
        </div>

        <Link
          href={`/sets/${set.id}`}
          className="text-foreground hover:text-primary line-clamp-1 text-sm font-bold transition-colors"
        >
          {set.name}
        </Link>

        {set.description ? (
          <p className="text-muted-foreground line-clamp-2 text-xs leading-relaxed">
            {set.description}
          </p>
        ) : (
          <p className="text-muted-foreground/80 text-xs">
            Bộ thẻ từ vựng &amp; ngữ pháp
          </p>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <div className="text-muted-foreground flex items-center justify-between text-xs tabular-nums">
            <span className="text-foreground font-semibold">
              {set.cardCount} thẻ
            </span>
            <span>
              Thuần thục {set.masteredCount}/{set.cardCount} (
              {set.masteryPercent}%)
            </span>
          </div>
          <Progress
            value={set.masteryPercent}
            className="gap-0"
            aria-label={`Tiến độ bộ thẻ ${set.name}`}
          />
        </div>

        <div className="border-border/60 flex items-center justify-between gap-2 border-t pt-3">
          <Button
            render={<Link href={`/sets/${set.id}`} />}
            nativeButton={false}
            variant="outline"
            size="xs"
            className="flex-1"
          >
            <BookOpenIcon data-icon="inline-start" />
            <span>Chi tiết</span>
          </Button>
          <Button
            render={<Link href={`/study/${set.id}`} />}
            nativeButton={false}
            variant="default"
            size="xs"
            className="flex-1"
          >
            <PlayIcon data-icon="inline-start" className="fill-current" />
            <span>Học ngay</span>
          </Button>
        </div>
      </div>
    </div>
  )
}
