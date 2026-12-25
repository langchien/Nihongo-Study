"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  BookOpenIcon,
  CalendarClockIcon,
  CheckCircle2Icon,
  ClockIcon,
  FlameIcon,
  LanguagesIcon,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import type {
  DashboardDailyGoal,
  DashboardKanjiSummary,
  DashboardMistakesSummary,
  DashboardSrsDueSummary,
  DashboardTodaySummary,
} from "@/lib/dal/dashboard"
import { DashboardKpiCard } from "./dashboard-kpi-card"

export interface DashboardKpiGridProps {
  today: DashboardTodaySummary
  dailyGoal: DashboardDailyGoal
  srsDue: DashboardSrsDueSummary
  kanjiProgress: DashboardKanjiSummary
  mistakes: DashboardMistakesSummary
  onOpenGoalDialog: () => void
}

export function DashboardKpiGrid({
  today,
  dailyGoal,
  srsDue,
  kanjiProgress,
  mistakes,
  onOpenGoalDialog,
}: DashboardKpiGridProps) {
  return (
    <section
      aria-label="Chỉ số tổng quan học tập"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* KPI 1: Hôm nay (tách vocabStudied / kanjiStudied + % mục tiêu ngày) */}
      <DashboardKpiCard
        title="Hôm nay"
        icon={<FlameIcon />}
        iconClassName="bg-primary/12 text-primary"
        value={today.totalStudied}
        subValue={`/ ${dailyGoal.dailyCardTarget} thẻ`}
        badge={
          dailyGoal.isCardTargetMet ? (
            <Badge variant="success">
              <CheckCircle2Icon data-icon="inline-start" />
              <span>Đạt mục tiêu</span>
            </Badge>
          ) : (
            <Badge variant="secondary" className="tabular-nums">
              {dailyGoal.cardProgressPercent}% mục tiêu
            </Badge>
          )
        }
        footer={
          <div className="flex w-full items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground inline-flex items-center gap-1 tabular-nums">
              <ClockIcon className="size-3.5" />
              <span>
                {today.timeSpentMinutes}/{dailyGoal.dailyTimeTarget} phút
              </span>
            </span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={onOpenGoalDialog}
            >
              Chỉnh mục tiêu
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-2">
          <Progress
            value={dailyGoal.cardProgressPercent}
            className="gap-0"
            aria-label="Tiến độ mục tiêu ngày"
          />
          <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-1 text-xs tabular-nums">
            <span>
              Từ vựng:{" "}
              <strong className="text-foreground font-semibold">
                {today.vocabStudied}
              </strong>
            </span>
            <span>
              Kanji:{" "}
              <strong className="text-foreground font-semibold">
                {today.kanjiStudied}
              </strong>
            </span>
          </div>
        </div>
      </DashboardKpiCard>

      {/* KPI 2: Cần ôn SRS hôm nay */}
      <DashboardKpiCard
        title="Cần ôn SRS hôm nay"
        icon={<CalendarClockIcon />}
        iconClassName="bg-warning-subtle text-warning-foreground"
        value={
          <span
            className={
              srsDue.totalDue > 0
                ? "text-warning-foreground text-2xl font-bold tracking-tight tabular-nums"
                : "text-foreground text-2xl font-bold tracking-tight tabular-nums"
            }
          >
            {srsDue.totalDue}
          </span>
        }
        subValue="mục đến hạn"
        badge={
          srsDue.totalDue === 0 ? (
            <Badge variant="success">Hoàn tất</Badge>
          ) : (
            <Badge variant="warning">Cần ôn</Badge>
          )
        }
        footer={
          <>
            <Button
              render={<Link href="/calendar" />}
              nativeButton={false}
              variant="outline"
              size="xs"
            >
              Lịch ôn
            </Button>
            <Button
              render={<Link href="/kanji/flashcards" />}
              nativeButton={false}
              variant="secondary"
              size="xs"
            >
              Ôn Kanji
            </Button>
            <Button
              render={<Link href="/library" />}
              nativeButton={false}
              variant="ghost"
              size="xs"
            >
              Thư viện
            </Button>
          </>
        }
      >
        <div className="text-muted-foreground flex flex-col gap-1 text-xs tabular-nums">
          <div className="flex items-center justify-between">
            <span>Từ vựng (Thẻ)</span>
            <strong className="text-foreground font-semibold">
              {srsDue.vocabDue}
            </strong>
          </div>
          <div className="flex items-center justify-between">
            <span>Kanji &amp; Từ ghép</span>
            <strong className="text-foreground font-semibold">
              {srsDue.kanjiDue}
            </strong>
          </div>
        </div>
      </DashboardKpiCard>

      {/* KPI 3: Tiến độ kho Kanji */}
      <DashboardKpiCard
        title="Tiến độ kho Kanji"
        icon={<LanguagesIcon />}
        iconClassName="bg-info-subtle text-info-foreground"
        value={kanjiProgress.learnedKanjis}
        subValue={`/ ${kanjiProgress.totalKanjis} chữ`}
        badge={
          <Badge variant="secondary" className="tabular-nums">
            {kanjiProgress.learnedPercent}%
          </Badge>
        }
        footer={
          <div className="flex w-full items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground tabular-nums">
              {kanjiProgress.totalLessons} bài · {kanjiProgress.totalCompounds}{" "}
              từ ghép
            </span>
            <Button
              render={<Link href="/kanji" />}
              nativeButton={false}
              variant="ghost"
              size="xs"
            >
              <span>Học chữ</span>
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-2">
          <Progress
            value={kanjiProgress.learnedPercent}
            className="gap-0"
            aria-label="Tiến độ học kho Kanji"
          />
          <span className="text-muted-foreground text-xs tabular-nums">
            {kanjiProgress.totalKanjis > 0
              ? `Còn ${kanjiProgress.unlearnedKanjis} chữ chưa đánh dấu đã học`
              : "Chưa có dữ liệu Kanji trong kho"}
          </span>
        </div>
      </DashboardKpiCard>

      {/* KPI 4: Sổ lỗi sai ACTIVE */}
      <DashboardKpiCard
        title="Sổ lỗi sai đang mở"
        icon={
          mistakes.activeTotal > 0 ? (
            <AlertTriangleIcon />
          ) : (
            <BookOpenIcon />
          )
        }
        iconClassName={
          mistakes.activeTotal > 0
            ? "bg-destructive/10 text-destructive"
            : "bg-success-subtle text-success-foreground"
        }
        value={
          <span
            className={
              mistakes.activeTotal > 0
                ? "text-destructive text-2xl font-bold tracking-tight tabular-nums"
                : "text-success-foreground text-2xl font-bold tracking-tight tabular-nums"
            }
          >
            {mistakes.activeTotal}
          </span>
        }
        subValue="mục ACTIVE"
        badge={
          mistakes.activeTotal > 0 ? (
            <Badge variant="destructive">Cần khắc phục</Badge>
          ) : (
            <Badge variant="success">Sạch lỗi</Badge>
          )
        }
        footer={
          <div className="flex w-full items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground tabular-nums">
              Đã khắc phục: {mistakes.masteredTotal}
            </span>
            <Button
              render={<Link href="/mistakes" />}
              nativeButton={false}
              variant={mistakes.activeTotal > 0 ? "secondary" : "ghost"}
              size="xs"
            >
              <span>Sổ lỗi sai</span>
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
          </div>
        }
      >
        <div className="text-muted-foreground flex flex-col gap-1 text-xs tabular-nums">
          <div className="flex items-center justify-between">
            <span>Từ vựng (Thẻ)</span>
            <strong className="text-foreground font-semibold">
              {mistakes.activeVocab}
            </strong>
          </div>
          <div className="flex items-center justify-between">
            <span>Kanji &amp; Từ ghép</span>
            <strong className="text-foreground font-semibold">
              {mistakes.activeKanjiGroup}
            </strong>
          </div>
        </div>
      </DashboardKpiCard>
    </section>
  )
}
