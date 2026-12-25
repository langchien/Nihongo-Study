"use client"

import * as React from "react"
import Link from "next/link"
import {
  BookOpenIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  ClipboardCheckIcon,
  FileJsonIcon,
  FolderIcon,
  FolderOpenIcon,
  LayersIcon,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Progress } from "@/components/ui/progress"
import type { DashboardLessonProgress } from "@/lib/dal/dashboard"
import {
  buildLessonFolderTree,
  type LessonFolderNode,
  type LessonFolderRecord,
} from "@/lib/kanji/lesson-folders/tree"

function LessonProgressRow({ lesson }: { lesson: DashboardLessonProgress }) {
  return (
    <div className="border-border bg-muted/30 flex flex-col gap-2.5 rounded-2xl border p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Badge variant="secondary">{lesson.code}</Badge>
          {lesson.jlptLevel ? (
            <Badge variant="outline">{lesson.jlptLevel}</Badge>
          ) : null}
          <span className="text-foreground truncate text-sm font-medium">
            {lesson.title}
          </span>
        </div>
        <span className="text-muted-foreground text-xs font-medium tabular-nums">
          Đã học {lesson.learnedKanjis}/{lesson.totalKanjis}
        </span>
      </div>

      <Progress
        value={lesson.percentage}
        className="gap-0"
        aria-label={`Tiến độ ${lesson.code}`}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-muted-foreground text-xs tabular-nums">
          Hoàn thành {lesson.percentage}%
        </span>
        <div className="flex items-center gap-2">
          <Button
            size="xs"
            variant="outline"
            render={<Link href={`/kanji?tab=lesson&group=${lesson.id}`} />}
            nativeButton={false}
          >
            <BookOpenIcon data-icon="inline-start" />
            <span>Học chữ</span>
          </Button>
          <Button
            size="xs"
            variant="secondary"
            render={<Link href={`/kanji/quiz?source=lesson&id=${lesson.id}`} />}
            nativeButton={false}
          >
            <ClipboardCheckIcon data-icon="inline-start" />
            <span>Trắc nghiệm</span>
          </Button>
        </div>
      </div>
    </div>
  )
}

function FolderNodeItem({
  node,
  openIds,
  onToggle,
}: {
  node: LessonFolderNode<DashboardLessonProgress>
  openIds: ReadonlySet<string>
  onToggle: (folderId: string, nextOpen: boolean) => void
}) {
  const isOpen = openIds.has(node.id)
  const hasChildren = node.children.length > 0 || node.directLessons.length > 0

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={(nextOpen) => onToggle(node.id, nextOpen)}
      className="flex flex-col gap-2"
    >
      <div className="border-border bg-card flex flex-col gap-2.5 rounded-2xl border p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CollapsibleTrigger
            className="focus-visible:border-ring focus-visible:ring-ring/30 flex min-w-0 flex-1 items-center gap-2 rounded-lg text-left outline-none focus-visible:ring-3"
            aria-label={
              isOpen
                ? `Thu gọn thư mục ${node.name}`
                : `Mở thư mục ${node.name}`
            }
          >
            {isOpen ? (
              <ChevronDownIcon className="text-muted-foreground size-4 shrink-0" />
            ) : (
              <ChevronRightIcon className="text-muted-foreground size-4 shrink-0" />
            )}
            {isOpen ? (
              <FolderOpenIcon className="text-primary size-4 shrink-0" />
            ) : (
              <FolderIcon className="text-muted-foreground size-4 shrink-0" />
            )}
            <span className="text-foreground truncate text-sm font-semibold">
              {node.name}
            </span>
            <Badge variant="secondary" className="shrink-0">
              {node.descendantLessonIds.length} bài
            </Badge>
          </CollapsibleTrigger>
          <span className="text-muted-foreground text-xs font-medium tabular-nums">
            Đã học {node.learnedKanjiCount}/{node.totalKanjiCount}
          </span>
        </div>

        <Progress
          value={node.percentage}
          className="gap-0"
          aria-label={`Tiến độ thư mục ${node.name}`}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-muted-foreground text-xs tabular-nums">
            Hoàn thành {node.percentage}%
          </span>
          <Button
            size="xs"
            variant="secondary"
            render={<Link href={`/kanji/quiz?source=folder&id=${node.id}`} />}
            nativeButton={false}
          >
            <ClipboardCheckIcon data-icon="inline-start" />
            <span>Trắc nghiệm thư mục</span>
          </Button>
        </div>
      </div>

      <CollapsibleContent>
        <div className="border-border flex flex-col gap-2 border-l pl-4">
          {!hasChildren ? (
            <p className="border-border text-muted-foreground rounded-xl border border-dashed px-3 py-2 text-xs">
              Thư mục chưa có bài học nào.
            </p>
          ) : (
            <>
              {node.children.map((child) => (
                <FolderNodeItem
                  key={child.id}
                  node={child}
                  openIds={openIds}
                  onToggle={onToggle}
                />
              ))}
              {node.directLessons.map((lesson) => (
                <LessonProgressRow key={lesson.id} lesson={lesson} />
              ))}
            </>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

export interface DashboardKanjiLessonTreeProps {
  lessons: DashboardLessonProgress[]
  lessonFolders: LessonFolderRecord[]
}

export function DashboardKanjiLessonTree({
  lessons,
  lessonFolders,
}: DashboardKanjiLessonTreeProps) {
  const tree = React.useMemo(
    () =>
      buildLessonFolderTree(lessonFolders, lessons, {
        getFolderId: (lesson) => lesson.folderId,
        getLessonId: (lesson) => lesson.id,
        getKanjiIds: (lesson) => lesson.kanjiIds,
        getLearnedKanjiIds: (lesson) => lesson.learnedKanjiIds,
      }),
    [lessonFolders, lessons]
  )

  const allFolderIds = React.useMemo(
    () => Array.from(tree.folderById.keys()),
    [tree.folderById]
  )

  const [openIds, setOpenIds] = React.useState<Set<string>>(
    () => new Set(tree.roots.slice(0, 2).map((node) => node.id))
  )

  const allExpanded =
    allFolderIds.length > 0 &&
    allFolderIds.every((folderId) => openIds.has(folderId))
  const allCollapsed = allFolderIds.every((folderId) => !openIds.has(folderId))

  const handleToggle = (folderId: string, nextOpen: boolean) => {
    setOpenIds((prev) => {
      const next = new Set(prev)
      if (nextOpen) {
        next.add(folderId)
      } else {
        next.delete(folderId)
      }
      return next
    })
  }

  return (
    <Card className="flex flex-col justify-between">
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="bg-muted text-foreground flex size-8 items-center justify-center rounded-xl [&>svg]:size-4">
            <LayersIcon />
          </div>
          <CardTitle className="text-base">
            Tiến độ bài học Kanji
          </CardTitle>
        </div>
        <CardDescription>
          Cây thư mục và lộ trình bài học chữ Hán, vào nhanh Học chữ hoặc Trắc
          nghiệm
        </CardDescription>
        <CardAction>
          <Badge variant="secondary" className="tabular-nums">
            {lessons.length} bài
          </Badge>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {lessons.length === 0 ? (
          <Empty className="border p-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <LayersIcon />
              </EmptyMedia>
              <EmptyTitle>Chưa có bài học Kanji nào</EmptyTitle>
              <EmptyDescription>
                Chuyển sang trung tâm Nhập / Xuất để nạp bài học Kanji đầu tiên
                từ JSON AI.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button
                render={<Link href="/import-export" />}
                nativeButton={false}
                size="sm"
              >
                <FileJsonIcon data-icon="inline-start" />
                <span>Nhập bài học Kanji</span>
              </Button>
            </EmptyContent>
          </Empty>
        ) : tree.roots.length > 0 ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => setOpenIds(new Set(allFolderIds))}
                disabled={allExpanded}
              >
                <ChevronsUpDownIcon data-icon="inline-start" />
                <span>Mở tất cả</span>
              </Button>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                onClick={() => setOpenIds(new Set())}
                disabled={allCollapsed}
              >
                <ChevronsDownUpIcon data-icon="inline-start" />
                <span>Thu gọn</span>
              </Button>
            </div>

            <div className="flex max-h-[460px] flex-col gap-2.5 overflow-y-auto pr-1">
              {tree.roots.map((node) => (
                <FolderNodeItem
                  key={node.id}
                  node={node}
                  openIds={openIds}
                  onToggle={handleToggle}
                />
              ))}

              {tree.rootLessons.length > 0 ? (
                <div className="flex flex-col gap-2 pt-1">
                  <div className="flex items-center gap-2 px-1">
                    <span className="text-muted-foreground text-xs font-semibold">
                      Chưa phân thư mục
                    </span>
                    <Badge variant="outline">
                      {tree.rootLessons.length} bài
                    </Badge>
                  </div>
                  {tree.rootLessons.map((lesson) => (
                    <LessonProgressRow key={lesson.id} lesson={lesson} />
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="flex max-h-[460px] flex-col gap-2.5 overflow-y-auto pr-1">
            {lessons.map((lesson) => (
              <LessonProgressRow key={lesson.id} lesson={lesson} />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
