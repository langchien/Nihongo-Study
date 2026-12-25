"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  ClipboardCheckIcon,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type {
  DashboardMistakesSummary,
  DashboardTopMistake,
} from "@/lib/dal/dashboard"

export interface DashboardTopMistakesProps {
  topMistakes: DashboardTopMistake[]
  summary: DashboardMistakesSummary
}

export function DashboardTopMistakes({
  topMistakes,
  summary,
}: DashboardTopMistakesProps) {
  return (
    <Card className="flex flex-col justify-between">
      <div>
        <CardHeader>
          <div className="flex items-center gap-2">
            <div className="bg-destructive/10 text-destructive flex size-8 items-center justify-center rounded-xl [&>svg]:size-4">
              <AlertTriangleIcon />
            </div>
            <CardTitle className="text-base">
              Top 5 mục hay sai nhất
            </CardTitle>
          </div>
          <CardDescription>
            Ưu tiên ôn lại các mục đang mở trong Sổ lỗi sai (Từ vựng, Chữ Hán
            &amp; Từ ghép)
          </CardDescription>
          <CardAction>
            <Badge
              variant={summary.activeTotal > 0 ? "destructive" : "secondary"}
              className="tabular-nums"
            >
              {summary.activeTotal} đang mở
            </Badge>
          </CardAction>
        </CardHeader>

        <CardContent className="pt-4">
          {topMistakes.length === 0 ? (
            <Empty className="border p-8">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CheckCircle2Icon />
                </EmptyMedia>
                <EmptyTitle>Chưa có lỗi sai cần khắc phục</EmptyTitle>
                <EmptyDescription>
                  Khi bấm Quên ở Flashcard hoặc trả lời sai ở Trắc nghiệm /
                  Luyện tập, mục đó sẽ tự động được lưu vào Sổ lỗi sai.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button
                    render={<Link href="/kanji/quiz" />}
                    nativeButton={false}
                    variant="outline"
                    size="sm"
                  >
                    <ClipboardCheckIcon data-icon="inline-start" />
                    <span>Trắc nghiệm Kanji</span>
                  </Button>
                  <Button
                    render={<Link href="/library" />}
                    nativeButton={false}
                    variant="secondary"
                    size="sm"
                  >
                    <span>Ôn bộ thẻ Từ vựng</span>
                  </Button>
                </div>
              </EmptyContent>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mục</TableHead>
                  <TableHead>Nội dung &amp; Nghĩa</TableHead>
                  <TableHead className="text-right">Số lần sai</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topMistakes.map((item) => {
                  if (item.itemType === "CARD") {
                    const showReading =
                      item.reading.trim().length > 0 &&
                      item.reading.trim() !== item.term.trim()
                    return (
                      <TableRow key={item.id}>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-japanese text-foreground text-base font-semibold">
                                {item.term}
                              </span>
                              <Badge variant="secondary" className="text-[10px]">
                                Từ vựng
                              </Badge>
                            </div>
                            {showReading ? (
                              <span className="font-japanese text-muted-foreground text-xs">
                                {item.reading}
                              </span>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-foreground max-w-52 truncate text-xs font-medium">
                              {item.definition}
                            </span>
                            {item.studySetName ? (
                              <span className="text-muted-foreground max-w-52 truncate text-[11px]">
                                {item.studySetName}
                              </span>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge
                            variant="destructive"
                            className="tabular-nums"
                          >
                            Sai {item.wrongCount} lần
                          </Badge>
                        </TableCell>
                      </TableRow>
                    )
                  }

                  // KANJI hoặc COMPOUND: chỉ hiển thị mặt chữ + Hán Việt + nghĩa tiếng Việt (không lộ âm đọc Kana)
                  return (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-japanese text-foreground text-lg font-semibold">
                            {item.surface}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {item.itemType === "KANJI" ? "Chữ đơn" : "Từ ghép"}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-0.5">
                          <span className="text-foreground text-xs font-semibold">
                            {item.hanViet}
                          </span>
                          <span className="text-muted-foreground max-w-52 truncate text-xs">
                            {item.meaningVi}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant="destructive" className="tabular-nums">
                          Sai {item.wrongCount} lần
                        </Badge>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </div>

      {topMistakes.length > 0 ? (
        <CardFooter className="border-border justify-between gap-2 border-t pt-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground tabular-nums">
              Từ vựng: {summary.activeVocab} · Kanji: {summary.activeKanjiGroup}
            </span>
          </div>
          <Button
            render={<Link href="/mistakes" />}
            nativeButton={false}
            size="sm"
          >
            <span>Mở Sổ lỗi sai</span>
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </CardFooter>
      ) : null}
    </Card>
  )
}
