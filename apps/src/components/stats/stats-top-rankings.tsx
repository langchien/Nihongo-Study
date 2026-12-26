"use client"

import Link from "next/link"
import { BookOpen, ExternalLink, Languages, Layers } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { TopKanjiLessonItem, TopVocabSetItem } from "@/lib/dal/stats"

export interface TopVocabSetsCardProps {
  topSets: TopVocabSetItem[]
}

export function TopVocabSetsCard({ topSets }: TopVocabSetsCardProps) {
  return (
    <div className="border-border bg-card flex flex-col gap-4 rounded-3xl border p-6 shadow-2xs">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-foreground flex items-center gap-2 text-sm font-bold">
            <Layers className="size-4 text-blue-500" />
            <span>Top 5 Bộ thẻ Từ vựng</span>
          </h4>
          <p className="text-muted-foreground mt-0.5 text-xs">
            Xếp hạng theo số lượt học và mức độ hoàn thành thẻ
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 rounded-lg text-xs"
          render={<Link href="/library" />}
          nativeButton={false}
        >
          <span>Thư viện</span>
          <ExternalLink data-icon="inline-end" className="size-3" />
        </Button>
      </div>

      {topSets.length > 0 ? (
        <div className="flex flex-col gap-3">
          {topSets.map((set, index) => (
            <Link
              key={set.id}
              href={`/sets/${set.id}`}
              className="border-border/60 hover:bg-muted/40 flex flex-col gap-2 rounded-2xl border p-3.5 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="bg-primary/10 text-primary flex size-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold">
                    {index + 1}
                  </span>
                  <span className="text-foreground truncate text-sm font-semibold">
                    {set.name}
                  </span>
                </div>
                <Badge variant="secondary" className="shrink-0 text-[11px]">
                  {set.sessionCount} phiên
                </Badge>
              </div>

              <div className="bg-muted h-1.5 w-full overflow-hidden rounded-full">
                <div
                  className="h-full rounded-full bg-blue-500 transition-all"
                  style={{ width: `${Math.min(100, set.progressPercent)}%` }}
                />
              </div>

              <div className="text-muted-foreground flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="size-3" />
                  Đã học {set.learnedCount}/{set.cardCount} thẻ · Thuần thục{" "}
                  <strong className="text-emerald-500">
                    {set.masteredCount}
                  </strong>
                </span>
                <span className="text-foreground font-mono font-semibold">
                  {set.progressPercent}%
                </span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="text-muted-foreground flex h-44 items-center justify-center text-xs">
          Chưa có bộ thẻ từ vựng nào.
        </div>
      )}
    </div>
  )
}

export interface TopKanjiLessonsCardProps {
  topLessons: TopKanjiLessonItem[]
}

export function TopKanjiLessonsCard({ topLessons }: TopKanjiLessonsCardProps) {
  return (
    <div className="border-border bg-card flex flex-col gap-4 rounded-3xl border p-6 shadow-2xs">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-foreground flex items-center gap-2 text-sm font-bold">
            <Languages className="size-4 text-amber-500" />
            <span>Top 5 Bài học Kanji</span>
          </h4>
          <p className="text-muted-foreground mt-0.5 text-xs">
            Xếp hạng theo tỷ lệ chữ Hán đã học (isLearned) & số lượt ôn
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 rounded-lg text-xs"
          render={<Link href="/kanji" />}
          nativeButton={false}
        >
          <span>Kho Kanji</span>
          <ExternalLink data-icon="inline-end" className="size-3" />
        </Button>
      </div>

      {topLessons.length > 0 ? (
        <div className="flex flex-col gap-3">
          {topLessons.map((lesson, index) => (
            <Link
              key={lesson.id}
              href={`/kanji?tab=lesson&group=${lesson.id}`}
              className="border-border/60 hover:bg-muted/40 flex flex-col gap-2 rounded-2xl border p-3.5 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-xs font-bold text-amber-600 dark:text-amber-400">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-muted-foreground font-mono text-[11px] font-semibold">
                        {lesson.code}
                      </span>
                      {lesson.jlptLevel && (
                        <Badge
                          variant="outline"
                          className="h-4 px-1.5 text-[10px]"
                        >
                          {lesson.jlptLevel}
                        </Badge>
                      )}
                    </div>
                    <p className="text-foreground truncate text-sm font-semibold">
                      {lesson.title}
                    </p>
                  </div>
                </div>
                <Badge variant="secondary" className="shrink-0 text-[11px]">
                  {lesson.sessionCount} phiên
                </Badge>
              </div>

              <div className="bg-muted h-1.5 w-full overflow-hidden rounded-full">
                <div
                  className="h-full rounded-full bg-amber-500 transition-all"
                  style={{ width: `${Math.min(100, lesson.progressPercent)}%` }}
                />
              </div>

              <div className="text-muted-foreground flex items-center justify-between text-[11px]">
                <span>
                  Đã học{" "}
                  <strong className="text-foreground">
                    {lesson.learnedKanjis}/{lesson.totalKanjis}
                  </strong>{" "}
                  chữ Hán
                </span>
                <span className="text-foreground font-mono font-semibold">
                  {lesson.progressPercent}%
                </span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="text-muted-foreground flex h-44 items-center justify-center text-xs">
          Chưa có bài học Kanji nào.
        </div>
      )}
    </div>
  )
}
